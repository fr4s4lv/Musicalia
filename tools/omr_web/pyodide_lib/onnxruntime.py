"""onnxruntime per Pyodide: le sessioni girano in JavaScript (onnxruntime-web)
tramite l'oggetto globale ponteOnnx; i metodi run sono asincroni."""
import os
import numpy as np
from js import ponteOnnx
from pyodide.ffi import to_js

_TIPI = {'float32': np.float32, 'float16': np.float16, 'int64': np.int64, 'int32': np.int32,
         'bool': np.bool_, 'uint8': np.uint8, 'int8': np.int8, 'float64': np.float64}


def _in_js(a):
    if isinstance(a, OrtValue):
        return a.js if a.js is not None else _in_js(a.arr)
    a = np.ascontiguousarray(a)
    if a.dtype == np.float64:
        a = a.astype(np.float32)
    return ponteOnnx.tensore(str(a.dtype), to_js(a.tobytes()), to_js(list(a.shape)))


class OrtValue:
    def __init__(self, js=None, arr=None):
        self.js, self.arr = js, arr

    @staticmethod
    def ortvalue_from_numpy(a, *args, **kwargs):
        return OrtValue(arr=np.ascontiguousarray(a))

    def numpy(self):
        if self.arr is None:
            tipo = str(self.js.type)
            dati = ponteOnnx.byte(self.js).to_bytes()
            forma = [int(x) for x in self.js.dims]
            self.arr = np.frombuffer(dati, dtype=_TIPI[tipo]).reshape(forma)
        return self.arr

    def shape(self):
        return list(self.numpy().shape)


class IOBinding:
    def __init__(self, sessione):
        self.s = sessione
        self.ingressi = {}
        self.nomi_uscite = []
        self.uscite = []

    def bind_cpu_input(self, nome, a):
        self.ingressi[nome] = a

    def bind_ortvalue_input(self, nome, v):
        self.ingressi[nome] = v

    def bind_output(self, nome, *args, **kwargs):
        if nome not in self.nomi_uscite:
            self.nomi_uscite.append(nome)

    def clear_binding_inputs(self):
        self.ingressi = {}

    def clear_binding_outputs(self):
        self.nomi_uscite = []

    def get_outputs(self):
        return self.uscite

    def copy_outputs_to_cpu(self):
        return [u.numpy() for u in self.uscite]


class InferenceSession:
    def __init__(self, percorso, *args, **kwargs):
        self.nome = os.path.basename(str(percorso))
        self.id = None

    async def _pronta(self):
        if self.id is None:
            self.id = await ponteOnnx.crea(self.nome)

    def get_providers(self):
        return ['CPUExecutionProvider']

    def io_binding(self):
        return IOBinding(self)

    async def _esegui(self, ingressi, nomi):
        await self._pronta()
        js = {k: _in_js(v) for k, v in ingressi.items()}
        uscite = await ponteOnnx.esegui(self.id, to_js(js, dict_converter=__import__('js').Object.fromEntries),
                                        to_js(list(nomi) if nomi else []))
        return uscite

    async def run(self, nomi_uscite, ingressi, *args, **kwargs):
        u = await self._esegui(ingressi, nomi_uscite)
        from js import Object
        nomi = list(nomi_uscite) if nomi_uscite else [str(x) for x in Object.keys(u)]
        return [OrtValue(js=getattr(u, n)).numpy() for n in nomi]

    async def run_with_iobinding(self, b=None, *args, iobinding=None, **kwargs):
        b = b or iobinding
        u = await self._esegui(b.ingressi, b.nomi_uscite)
        b.uscite = [OrtValue(js=getattr(u, n)) for n in b.nomi_uscite]


def get_available_providers():
    return ['CPUExecutionProvider']


def set_default_logger_severity(*args):
    pass


def preload_dlls(*args, **kwargs):
    pass


class SessionOptions:
    pass
