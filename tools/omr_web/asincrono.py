"""Copia homr rendendo asincrone (async/await) le funzioni che usano i modelli ONNX,
così in Pyodide i modelli possono girare con onnxruntime-web (che risponde con promesse).
Le chiamate si risolvono per modulo: funzioni omonime in moduli diversi restano distinte."""
import ast, os, shutil, sys

SORG, DEST = sys.argv[1], sys.argv[2]
ESCLUSI = {'training', '__pycache__'}
RICEVITORI_ONNX = ('session', 'model', 'net', 'encoder', '_segnet_inference')

moduli = {}  # nome modulo -> albero
for radice, cartelle, nomi in os.walk(SORG):
    cartelle[:] = [c for c in cartelle if c not in ESCLUSI]
    for n in nomi:
        if n.endswith('.py'):
            p = os.path.join(radice, n)
            rel = os.path.relpath(p, os.path.dirname(SORG))[:-3].replace(os.sep, '.')
            if rel.endswith('.__init__'): rel = rel[:-9]
            moduli[rel] = (p, ast.parse(open(p, encoding='utf-8').read()))

# importazioni: per ogni modulo, nome locale -> ('mod', modulo) | ('fun', modulo, nome)
importati = {}
for m, (p, albero) in moduli.items():
    tab = {}
    pacchetto = m if p.endswith('__init__.py') else m.rsplit('.', 1)[0]
    for n in ast.walk(albero):
        if isinstance(n, ast.Import):
            for a in n.names:
                if a.asname: tab[a.asname] = ('mod', a.name)
        elif isinstance(n, ast.ImportFrom):
            base = n.module or ''
            if n.level:
                parti = pacchetto.split('.')
                base = '.'.join(parti[: len(parti) - (n.level - 1)] + ([n.module] if n.module else []))
            for a in n.names:
                locale = a.asname or a.name
                if f'{base}.{a.name}' in moduli: tab[locale] = ('mod', f'{base}.{a.name}')
                else: tab[locale] = ('fun', base, a.name)
    importati[m] = tab

def funzioni_di(albero):
    """(funzione, classe o None) per le funzioni di primo livello e i metodi"""
    for n in albero.body:
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)): yield n, None
        if isinstance(n, ast.ClassDef):
            for x in n.body:
                if isinstance(x, (ast.FunctionDef, ast.AsyncFunctionDef)): yield x, n.name

chiavi = {}  # id(def) -> chiave
for m, (p, albero) in moduli.items():
    for fn, cls in funzioni_di(albero):
        chiavi[id(fn)] = ('metodo', fn.name) if cls else ('fun', m, fn.name)
asincrone = set()

def chiamata_asincrona(c, m):
    f = c.func
    if isinstance(f, ast.Name):
        if ('fun', m, f.id) in asincrone: return True
        imp = importati[m].get(f.id)
        return bool(imp and imp[0] == 'fun' and ('fun', imp[1], imp[2]) in asincrone)
    if isinstance(f, ast.Attribute):
        ricevitore = ast.unparse(f.value)
        if f.attr in ('run', 'run_with_iobinding'):
            return any(r in ricevitore for r in RICEVITORI_ONNX)
        if f.attr == 'read':
            return ricevitore == 'reader'
        if isinstance(f.value, ast.Name):
            imp = importati[m].get(f.value.id)
            if imp and imp[0] == 'mod':
                return ('fun', imp[1], f.attr) in asincrone
        return ('metodo', f.attr) in asincrone
    return False

def corpo(fn):
    pila = list(fn.body)
    while pila:
        n = pila.pop()
        yield n
        for figlio in ast.iter_child_nodes(n):
            if not isinstance(figlio, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda, ast.ClassDef)):
                pila.append(figlio)

def_asincrone = set()
cambiato = True
while cambiato:
    cambiato = False
    for m, (p, albero) in moduli.items():
        for fn, _ in funzioni_di(albero):
            if id(fn) in def_asincrone: continue
            if any(isinstance(n, ast.Call) and chiamata_asincrona(n, m) for n in corpo(fn)):
                def_asincrone.add(id(fn)); asincrone.add(chiavi[id(fn)]); cambiato = True
print('asincrone:', sorted(k[-1] if k[0] == 'metodo' else f'{k[1]}.{k[2]}' for k in asincrone), file=sys.stderr)

class Trasforma(ast.NodeTransformer):
    def __init__(self, m):
        self.m, self.pila = m, []
    def visit_FunctionDef(self, n):
        asinc = id(n) in def_asincrone
        self.pila.append(asinc); self.generic_visit(n); self.pila.pop()
        if asinc:
            return ast.copy_location(ast.AsyncFunctionDef(**{k: getattr(n, k) for k in n._fields if hasattr(n, k)}), n)
        return n
    def visit_AsyncFunctionDef(self, n):
        self.pila.append(True); self.generic_visit(n); self.pila.pop(); return n
    def visit_Call(self, n):
        asinc = chiamata_asincrona(n, self.m) and bool(self.pila) and self.pila[-1]
        self.generic_visit(n)
        return ast.copy_location(ast.Await(value=n), n) if asinc else n
    def visit_Lambda(self, n):
        for x in ast.walk(n):
            if isinstance(x, ast.Call) and chiamata_asincrona(x, self.m):
                raise SystemExit(f'lambda con chiamata asincrona: {ast.unparse(n)}')
        return n

if os.path.exists(DEST): shutil.rmtree(DEST)
for m, (p, albero) in moduli.items():
    out = os.path.join(DEST, os.path.relpath(p, SORG))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf-8').write(ast.unparse(ast.fix_missing_locations(Trasforma(m).visit(albero))))
for radice, cartelle, nomi in os.walk(SORG):
    cartelle[:] = [c for c in cartelle if c not in ESCLUSI]
    for n in nomi:
        if not n.endswith(('.py', '.onnx', '.pyc')):
            rel = os.path.relpath(os.path.join(radice, n), SORG)
            os.makedirs(os.path.join(DEST, os.path.dirname(rel)), exist_ok=True)
            shutil.copy(os.path.join(radice, n), os.path.join(DEST, rel))
