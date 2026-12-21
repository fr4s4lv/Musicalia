"""Percussioni senza altezza determinata: strumenti, parti suonabili («pezzi») e colpi.

Ogni colpo indica il campione da cui nasce:
  k:N  set «Standard» del FluidR3_GM (nota N della mappa delle percussioni General MIDI)
  o:N  set «Orchestra» del FluidR3_GM
  v:…  registrazione della Versilian Community Sample Library (VCSL, CC0), percorso relativo
Il programma suoni.py li converte in assets/suoni/percussioni/<numero>.mp3.

Forme dei pezzi (per la scheda suonabile):
  pelle  — un tamburo visto dall'alto: zone centro / bordo / cerchio
  piatto — un piatto visto dall'alto: zone campana / corpo / bordo
  oggetto — tutto il resto: un pulsante per ogni colpo
Un colpo con «rullo» viene ribattuto rapidamente (un rullo) dal motore della scheda.
"""

M = 'membranofoni'
I = 'idiofoni'

S_SNARE = 'v:Membranophones/Struck Membranophones/Snare Drum, Modern 1/'
S_ROPE = 'v:Membranophones/Struck Membranophones/Snare Drum, Rope Tension/'
S_BD = 'v:Membranophones/Struck Membranophones/Bass Drum 1/'
S_BONGO = 'v:Membranophones/Struck Membranophones/Bongos/'
S_CONGA = 'v:Membranophones/Struck Membranophones/Conga/'
S_DARB = 'v:Membranophones/Struck Membranophones/Darbuka/'
S_FRAME = 'v:Membranophones/Struck Membranophones/Frame Drum/'
S_ID = 'v:Idiophones/Struck Idiophones/'


def c(zona, nome, s, rullo=False):
    x = {'zona': zona, 'nome': nome, 's': s}
    if rullo:
        x['rullo'] = True
    return x


def pz(nome, forma, colpi, **extra):
    d = {'nome': nome, 'forma': forma, 'colpi': colpi}
    d.update(extra)
    return d


STRUMENTI = [
    # ------------------------------------------------------------------ membranofoni
    dict(id='rullante', nome='Tamburo rullante', classe=M, famiglia='Tamburi a bacchette', pezzi=[
        pz('Rullante', 'pelle', [
            c('centro', 'Colpo al centro', S_SNARE + 'Snare2_HitSN_v6_rr1_Mid.wav'),
            c('bordo', 'Colpo leggero', S_SNARE + 'Snare2_HitSN_v3_rr1_Mid.wav'),
            c('cerchio', 'Sul cerchio (side stick)', S_SNARE + 'Snare2_stick_v1_rr1_Mid.wav'),
            c('pulsante', 'Senza cordiera', S_SNARE + 'Snare2_HitNS_v5_rr1_Mid.wav'),
            c('pulsante', 'Rullo', S_SNARE + 'Snare2_rollSN_v4_rr1_Mid.wav'),
        ])]),
    dict(id='tamburo-militare', nome='Tamburo militare', classe=M, famiglia='Tamburi a bacchette', pezzi=[
        pz('Tamburo', 'pelle', [
            c('centro', 'Colpo', S_ROPE + 'Hi/RopeSnare_hi_sn_Main_vl2_rr1.wav'),
            c('bordo', 'Colpo leggero', S_ROPE + 'Hi/RopeSnare_hi_sn_Main_vl1_rr1.wav'),
            c('cerchio', 'Sul cerchio', S_ROPE + 'RopeSnare_sidestick_Main_vl2_rr1.wav'),
            c('pulsante', 'Rullo', S_ROPE + 'Hi/RopeSnare_hi_sn_Main_vl1_rr2.wav', rullo=True),
        ])]),
    dict(id='grancassa', nome='Grancassa', classe=M, famiglia='Tamburi a bacchette', pezzi=[
        pz('Grancassa', 'pelle', [
            c('centro', 'Colpo forte', S_BD + 'BDrumNew_hit_v7_rr1_Sum.wav'),
            c('bordo', 'Colpo piano', S_BD + 'BDrumNew_hit_v3_rr1_Sum.wav'),
            c('pulsante', 'Rullo (tuono)', S_BD + 'BDrumNew_hit_v2_rr1_Sum.wav', rullo=True),
            c('pulsante', 'Grancassa da concerto (soffice)', 'o:36'),
        ])]),
    dict(id='batteria', nome='Batteria', classe=M, famiglia='Batteria', batteria=True, pezzi=[
        pz('Crash', 'piatto', [c('corpo', 'Crash', 'k:49'), c('bordo', 'Crash', 'k:49'), c('campana', 'Crash', 'k:49')], x=150, y=70, r=58),
        pz('Ride', 'piatto', [c('corpo', 'Ride', 'k:51'), c('campana', 'Campana del ride', 'k:53'), c('bordo', 'Ride', 'k:59')], x=470, y=78, r=64),
        pz('Charleston', 'piatto', [c('corpo', 'Chiuso', 'k:42'), c('bordo', 'Aperto', 'k:46'), c('campana', 'Chiuso', 'k:42')], x=58, y=188, r=46),
        pz('Tom alto', 'pelle', [c('centro', 'Tom alto', 'k:50'), c('bordo', 'Tom alto', 'k:48')], x=250, y=110, r=38),
        pz('Tom medio', 'pelle', [c('centro', 'Tom medio', 'k:47'), c('bordo', 'Tom medio', 'k:45')], x=345, y=110, r=42),
        pz('Rullante', 'pelle', [c('centro', 'Rullante', 'k:38'), c('bordo', 'Rullante', 'k:40'), c('cerchio', 'Side stick', 'k:37')], x=165, y=210, r=50),
        pz('Timpano', 'pelle', [c('centro', 'Tom basso', 'k:43'), c('bordo', 'Tom basso', 'k:41')], x=455, y=225, r=58),
        pz('Cassa', 'pelle', [c('centro', 'Cassa', 'k:36'), c('bordo', 'Cassa', 'k:35')], x=305, y=250, r=72),
        pz('Pedale del charleston', 'oggetto', [c('pulsante', 'Pedale', 'k:44')], x=58, y=282, r=26),
    ], ritmo={'bpm': 100, 'battiti': 16, 'colpi': [
        # (ottavo, pezzo, colpo) — un ritmo rock di due battute, con un giro sui tom
        [0, 7, 0], [0, 2, 0], [1, 2, 0], [2, 5, 0], [2, 2, 0], [3, 2, 0], [4, 7, 0], [4, 2, 0], [5, 7, 0], [5, 2, 0],
        [6, 5, 0], [6, 2, 0], [7, 2, 1],
        [8, 7, 0], [8, 2, 0], [9, 2, 0], [10, 5, 0], [10, 2, 0], [11, 2, 0], [12, 7, 0], [12, 2, 0], [13, 3, 0],
        [13.5, 3, 0], [14, 4, 0], [14.5, 4, 0], [15, 6, 0], [15.5, 6, 0], [16, 0, 0], [16, 7, 0]]}),
    dict(id='timbales', nome='Timbales', classe=M, famiglia='Tamburi latinoamericani', pezzi=[
        pz('Timbal alto', 'pelle', [c('centro', 'Timbal alto', 'k:65')]),
        pz('Timbal basso', 'pelle', [c('centro', 'Timbal basso', 'k:66')]),
    ]),
    dict(id='bonghi', nome='Bonghi', classe=M, famiglia='Tamburi latinoamericani', pezzi=[
        pz('Macho (acuto)', 'pelle', [c('centro', 'Aperto', S_BONGO + 'BongoH_Hit1_v2_rr1_Mid.wav'),
                                      c('bordo', 'Smorzato', S_BONGO + 'BongoH_HitMuted1_v2_rr1_Mid.wav'),
                                      c('pulsante', 'Rullo', S_BONGO + 'BongoH_Roll_v3_rr1_Mid.wav')]),
        pz('Hembra (grave)', 'pelle', [c('centro', 'Aperto', S_BONGO + 'BongoL_Hit1_v2_rr1_Mid.wav'),
                                       c('bordo', 'Smorzato', S_BONGO + 'BongoL_HitMuted2_v2_rr1_Mid.wav'),
                                       c('pulsante', 'Rullo', S_BONGO + 'BongoL_Roll_v3_rr1_Mid.wav')]),
    ]),
    dict(id='congas', nome='Congas', classe=M, famiglia='Tamburi latinoamericani', pezzi=[
        pz('Quinto', 'pelle', [c('bordo', 'Aperto', S_CONGA + 'Quinto_HitN_v2_rr1_Sum.wav'), c('centro', 'Slap', S_CONGA + 'Quinto_HitFM1_v2_rr1_Sum.wav')]),
        pz('Conga', 'pelle', [c('bordo', 'Aperto', S_CONGA + 'Conga_HitN_v2_rr1_Sum.wav'), c('centro', 'Slap', S_CONGA + 'Conga_HitFM_v2_rr1_Sum.wav')]),
        pz('Tumba', 'pelle', [c('bordo', 'Aperto', S_CONGA + 'Tumba_HitN_v2_rr1_Sum.wav'), c('centro', 'Slap', S_CONGA + 'Tumba_HitFM_v3_rr1_Sum.wav')]),
    ]),
    dict(id='surdo', nome='Surdo', classe=M, famiglia='Tamburi latinoamericani', pezzi=[
        pz('Surdo', 'pelle', [c('centro', 'Aperto', 'k:87'), c('bordo', 'Smorzato', 'k:86')]),
    ]),
    dict(id='cuica', nome='Cuíca', classe=M, famiglia='Tamburi a frizione', pezzi=[
        pz('Cuíca', 'pelle', [c('centro', 'Acuta', 'k:78'), c('bordo', 'Grave (aperta)', 'k:79')]),
    ]),
    dict(id='putipu', nome='Putipù', classe=M, famiglia='Tamburi a frizione', senza_suono=True, pezzi=[pz('Putipù', 'pelle', [])]),
    dict(id='tamburello', nome='Tamburello', classe=M, famiglia='Tamburi a cornice', pezzi=[
        pz('Tamburello', 'pelle', [c('centro', 'Colpo', S_ID + 'Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav'),
                                   c('bordo', 'Colpo leggero', S_ID + 'Tambourine 1/Tamb1_Hit_v1_rr1_Mid.wav'),
                                   c('pulsante', 'Scuotere', S_ID + 'Tambourine 1/Tamb1_Shake_rr1_Mid.wav'),
                                   c('pulsante', 'Rullo (col pollice)', S_ID + 'Tambourine 1/Tamb1_Roll_v2_rr1_Mid.wav')]),
    ]),
    dict(id='tamburo-a-cornice', nome='Tamburo a cornice', classe=M, famiglia='Tamburi a cornice', pezzi=[
        pz('Grande', 'pelle', [c('centro', 'Colpo', S_FRAME + 'HDrumL_Hit_v3_rr1_Sum.wav'),
                               c('bordo', 'Smorzato', S_FRAME + 'HDrumL_HitMuted_v3_rr1_Sum.wav'),
                               c('cerchio', 'Con la mano', S_FRAME + 'HDrumL_Hand_rr1_Sum.wav')]),
        pz('Piccolo', 'pelle', [c('centro', 'Colpo', S_FRAME + 'HDrumS_Hit_v3_rr1_Sum.wav'),
                                c('bordo', 'Smorzato', S_FRAME + 'HDrumS_HitMuted_v3_rr1_Sum.wav'),
                                c('cerchio', 'Con la mano', S_FRAME + 'HDrumS_Hand_v1_rr1_Sum.wav')]),
    ]),
    dict(id='tamburello-salentino', nome='Tamburello salentino', classe=M, famiglia='Tamburi a cornice', senza_suono=True, pezzi=[pz('Tamburello', 'pelle', [])]),
    dict(id='bodhran', nome='Bodhrán', classe=M, famiglia='Tamburi a cornice', senza_suono=True, pezzi=[pz('Bodhrán', 'pelle', [])]),
    dict(id='daf', nome='Daf', classe=M, famiglia='Tamburi a cornice', senza_suono=True, pezzi=[pz('Daf', 'pelle', [])]),
    dict(id='riq', nome='Riq', classe=M, famiglia='Tamburi a cornice', senza_suono=True, pezzi=[pz('Riq', 'pelle', [])]),
    dict(id='pandeiro', nome='Pandeiro', classe=M, famiglia='Tamburi a cornice', senza_suono=True, pezzi=[pz('Pandeiro', 'pelle', [])]),
    dict(id='darbuka', nome='Darbuka', classe=M, famiglia='Tamburi a calice', pezzi=[
        pz('Darbuka', 'pelle', [c('centro', 'Dum (grave)', S_DARB + 'Darbuka_1_hit_vl2_rr1.wav'),
                                c('bordo', 'Tek (secco)', S_DARB + 'Darbuka_3_hit_vl2_rr1.wav'),
                                c('cerchio', 'Ka (sul bordo)', S_DARB + 'Darbuka_4_hit_vl2_rr1.wav'),
                                c('pulsante', 'Colpo smorzato', S_DARB + 'Darbuka_2_hit_vl2_rr1.wav'),
                                c('pulsante', 'Schiocco', S_DARB + 'Darbuka_5_hit_vl2_rr1.wav')]),
    ], ritmo={'bpm': 100, 'battiti': 4, 'colpi': [[0, 0, 0], [1, 0, 1], [1.5, 0, 2], [2, 0, 0], [3, 0, 1], [3.5, 0, 1], [4, 0, 0]]}),
    dict(id='djembe', nome='Djembe', classe=M, famiglia='Tamburi a calice', senza_suono=True, pezzi=[pz('Djembe', 'pelle', [])]),
    dict(id='tabla', nome='Tabla', classe=M, famiglia='Tamburi del mondo', senza_suono=True, pezzi=[pz('Dayan', 'pelle', []), pz('Bayan', 'pelle', [])]),
    dict(id='mridangam', nome='Mridangam', classe=M, famiglia='Tamburi del mondo', senza_suono=True, pezzi=[pz('Mridangam', 'pelle', [])]),
    dict(id='talking-drum', nome='Tamburo parlante', classe=M, famiglia='Tamburi del mondo', senza_suono=True, pezzi=[pz('Tamburo', 'pelle', [])]),
    dict(id='ocean-drum', nome='Ocean drum', classe=M, famiglia='Effetti', pezzi=[
        pz('Ocean drum', 'oggetto', [c('pulsante', 'Onda lenta', S_ID.replace('Idiophones/Struck Idiophones/', 'Membranophones/Other Membranophones/') + 'Ocean Drum/OceanDrum_Sus_1_Mid.wav'),
                                     c('pulsante', 'Onda ampia', S_ID.replace('Idiophones/Struck Idiophones/', 'Membranophones/Other Membranophones/') + 'Ocean Drum/OceanDrum_Sus_3_Mid.wav')]),
    ]),
    # ------------------------------------------------------------------ idiofoni: piatti e gong
    dict(id='piatti-a-due', nome='Piatti a due', classe=I, famiglia='Piatti e gong', pezzi=[
        pz('Piatti', 'piatto', [c('corpo', 'Colpo forte', S_ID + 'Clash Cymbals 1/cymbal_crash1_ff2.wav'),
                                c('bordo', 'Colpo piano', S_ID + 'Clash Cymbals 1/cymbal_crash1_mp1.wav'),
                                c('campana', 'Colpo secco (smorzato)', S_ID + 'Clash Cymbals 1/cymbal_crash1_short1.wav')]),
    ]),
    dict(id='piatto-sospeso', nome='Piatto sospeso', classe=I, famiglia='Piatti e gong', pezzi=[
        pz('Piatto', 'piatto', [c('corpo', 'Con il battente', S_ID + 'Suspended Cymbal 1/susCymb1_hit_f1.wav'),
                                c('campana', 'Sulla campana', S_ID + 'Suspended Cymbal 1/susCymb1_hit_bell_mf1.wav'),
                                c('bordo', 'Con la bacchetta', S_ID + 'Suspended Cymbal 1/susCymb1_hit_stick_f1.wav'),
                                c('pulsante', 'Rullo in crescendo', S_ID + 'Suspended Cymbal 1/susCymb1_cresc_4s.wav'),
                                c('pulsante', "Con l'archetto", S_ID + 'Suspended Cymbal 1/susCymb1_bow_13.wav')]),
    ]),
    dict(id='piatti-batteria', nome='Piatti della batteria', classe=I, famiglia='Piatti e gong', pezzi=[
        pz('Crash', 'piatto', [c('corpo', 'Crash', 'k:49'), c('bordo', 'Crash', 'k:57')]),
        pz('Ride', 'piatto', [c('corpo', 'Ride', 'k:51'), c('campana', 'Campana', 'k:53'), c('bordo', 'Ride', 'k:59')]),
        pz('Splash', 'piatto', [c('corpo', 'Splash', 'k:55')]),
        pz('China', 'piatto', [c('corpo', 'China', 'k:52')]),
    ]),
    dict(id='charleston', nome='Charleston', classe=I, famiglia='Piatti e gong', pezzi=[
        pz('Charleston', 'piatto', [c('corpo', 'Chiuso', 'k:42'), c('bordo', 'Aperto', 'k:46'), c('campana', 'Chiuso', 'k:42'),
                                    c('pulsante', 'Con il pedale', 'k:44')]),
    ], ritmo={'bpm': 110, 'battiti': 4, 'colpi': [[0, 0, 0], [0.5, 0, 0], [1, 0, 0], [1.5, 0, 1], [2, 0, 3], [2.5, 0, 0], [3, 0, 0], [3.5, 0, 1], [4, 0, 3]]}),
    dict(id='tam-tam', nome='Tam-tam', classe=I, famiglia='Piatti e gong', pezzi=[
        pz('Tam-tam', 'piatto', [c('corpo', 'Colpo forte', S_ID + 'Gong 1/gong_f.wav'),
                                 c('bordo', 'Colpo piano', S_ID + 'Gong 1/gong_p.wav'),
                                 c('campana', 'Colpo fortissimo', S_ID + 'Gong 1/gong_fff.wav'),
                                 c('pulsante', 'Strisciato', S_ID + 'Gong 1/gong_scrape_mf.wav')]),
    ]),
    dict(id='crotali', nome='Cimbalini', classe=I, famiglia='Piatti e gong', pezzi=[
        pz('Cimbalini', 'piatto', [c('corpo', 'Colpo', S_ID + 'Finger Cymbals/Fing_Cymb.wav')]),
    ]),
    # ------------------------------------------------------------------ idiofoni: metalli
    dict(id='triangolo', nome='Triangolo', classe=I, famiglia='Percussioni metalliche', pezzi=[
        pz('Triangolo', 'oggetto', [c('pulsante', 'Colpo', S_ID + 'Triangles/Triangle3_Hit_v2_rr1_Mid.wav'),
                                    c('pulsante', 'Colpo leggero', S_ID + 'Triangles/Triangle3_Hit_v1_rr1_Mid.wav'),
                                    c('pulsante', 'Smorzato', S_ID + 'Triangles/Triangle3_HitM_v2_rr1_Mid.wav'),
                                    c('pulsante', 'Trillo', S_ID + 'Triangles/Triangle3_Roll_v2_rr1_Mid.wav')]),
    ]),
    dict(id='campanaccio', nome='Campanaccio', classe=I, famiglia='Percussioni metalliche', pezzi=[
        pz('Campanaccio', 'oggetto', [c('pulsante', 'Aperto', S_ID + 'Cowbells/Cowbell1_Normal_v3_rr1_Mid.wav'),
                                      c('pulsante', 'Smorzato', S_ID + 'Cowbells/Cowbell1_Muted_v3_rr1_Mid.wav'),
                                      c('pulsante', 'Campanaccio grande', S_ID + 'Cowbells/Cowbell2_Normal_v3_rr1_Mid.wav')]),
    ], ritmo={'bpm': 110, 'battiti': 4, 'colpi': [[0, 0, 0], [1, 0, 1], [1.5, 0, 1], [2, 0, 0], [2.5, 0, 1], [3, 0, 1], [4, 0, 0]]}),
    dict(id='agogo', nome='Agogô', classe=I, famiglia='Percussioni metalliche', pezzi=[
        pz('Agogô', 'oggetto', [c('pulsante', 'Campana acuta', S_ID + 'Agogo Bells/Agogo_High_v2_rr1_Mid.wav'),
                                c('pulsante', 'Campana grave', S_ID + 'Agogo Bells/Agogo_Low_v2_rr1_Mid.wav')]),
    ], ritmo={'bpm': 105, 'battiti': 4, 'colpi': [[0, 0, 0], [0.5, 0, 0], [1, 0, 1], [1.5, 0, 0], [2, 0, 1], [2.5, 0, 1], [3, 0, 0], [3.5, 0, 1], [4, 0, 0]]}),
    dict(id='sonagli', nome='Sonagli', classe=I, famiglia='Percussioni metalliche', pezzi=[
        pz('Sonagli', 'oggetto', [c('pulsante', 'Scossa', S_ID + 'Sleigh Bells/sleighbell1_shake1.wav'),
                                  c('pulsante', 'Colpo', S_ID + 'Sleigh Bells/Sleighbells_Hit_rr1_Mid.wav')]),
    ]),
    dict(id='albero-di-campane', nome='Albero di campane', classe=I, famiglia='Percussioni metalliche', pezzi=[
        pz('Albero di campane', 'oggetto', [c('pulsante', 'Glissando', S_ID + 'Bell Tree/Stroke/BellTree_Stroke_3_Mid.wav'),
                                            c('pulsante', 'Glissando lento', S_ID + 'Bell Tree/Stroke/BellTree_Stroke_10_Mid.wav')]),
    ]),
    dict(id='mark-tree', nome='Campanelli a vento', classe=I, famiglia='Percussioni metalliche', pezzi=[
        pz('Campanelli', 'oggetto', [c('pulsante', 'Verso gli acuti', S_ID + 'Mark Trees/Legacy/windchimes_asc1.wav'),
                                     c('pulsante', 'Verso i gravi', S_ID + 'Mark Trees/Legacy/windchimes_desc1.wav'),
                                     c('pulsante', 'Sfiorati', S_ID + 'Mark Trees/Legacy/windchimes_random.wav')]),
    ]),
    dict(id='incudine', nome='Incudine', classe=I, famiglia='Percussioni metalliche', pezzi=[
        pz('Incudine', 'oggetto', [c('pulsante', 'Colpo forte', S_ID + 'Anvil/Anvil_Hit1_v3_rr1_Mid.wav'),
                                   c('pulsante', 'Colpo piano', S_ID + 'Anvil/Anvil_Hit1_v1_rr1_Mid.wav'),
                                   c('pulsante', 'Altro punto', S_ID + 'Anvil/Anvil_Hit3_v2_rr1_Mid.wav')]),
    ]),
    dict(id='freno', nome='Tamburo di freno', classe=I, famiglia='Percussioni metalliche', pezzi=[
        pz('Tamburo di freno', 'oggetto', [c('pulsante', 'Con il martello', S_ID + 'Brake Drum/BrakeDrum1_Hammer_v2_rr1_Mid.wav'),
                                           c('pulsante', 'Con il battente di lana', S_ID + 'Brake Drum/BrakeDrum1_YarnM_v2_rr1_Mid.wav')]),
    ]),
    dict(id='flexatone', nome='Flexatone', classe=I, famiglia='Percussioni metalliche', pezzi=[
        pz('Flexatone', 'oggetto', [c('pulsante', 'Scossa', S_ID + 'Flexatone/flexatone1.wav'),
                                    c('pulsante', 'Glissando lungo', S_ID + 'Flexatone/flexatone_long.wav'),
                                    c('pulsante', 'Veloce', S_ID + 'Flexatone/flexatone_fast.wav')]),
    ]),
    # ------------------------------------------------------------------ idiofoni: legni
    dict(id='legnetti', nome='Legnetti (claves)', classe=I, famiglia='Percussioni in legno', pezzi=[
        pz('Legnetti', 'oggetto', [c('pulsante', 'Colpo', S_ID + 'Claves/Claves1_Hit_v2_rr1_Mid.wav'),
                                   c('pulsante', 'Colpo forte', S_ID + 'Claves/Claves1_Hit_v3_rr1_Mid.wav')]),
    ], ritmo={'bpm': 100, 'battiti': 8, 'colpi': [[0, 0, 1], [1.5, 0, 0], [3, 0, 0], [5, 0, 0], [6, 0, 0], [8, 0, 1]]}),
    dict(id='wood-block', nome='Wood-block', classe=I, famiglia='Percussioni in legno', pezzi=[
        pz('Wood-block', 'oggetto', [c('pulsante', 'Acuto', 'k:76'), c('pulsante', 'Grave', 'k:77'),
                                     c('pulsante', 'Colpo secco', S_ID + 'Woodblock/wood_click_f_rr1.wav')]),
    ]),
    dict(id='temple-blocks', nome='Temple blocks', classe=I, famiglia='Percussioni in legno', senza_suono=True, pezzi=[pz('Temple blocks', 'oggetto', [])]),
    dict(id='nacchere', nome='Nacchere', classe=I, famiglia='Percussioni in legno', pezzi=[
        pz('Nacchere', 'oggetto', [c('pulsante', 'Colpo', 'k:85'), c('pulsante', 'Rullo', 'k:85', rullo=True)]),
    ]),
    dict(id='frusta', nome='Frusta', classe=I, famiglia='Percussioni in legno', pezzi=[
        pz('Frusta', 'oggetto', [c('pulsante', 'Schiocco', S_ID + 'Slapstick/slapstick_rr1.wav'),
                                 c('pulsante', 'Schiocco leggero', S_ID + 'Slapstick/slapstick_quiet_rr1.wav')]),
    ]),
    dict(id='raganella', nome='Raganella', classe=I, famiglia='Percussioni in legno', pezzi=[
        pz('Raganella', 'oggetto', [c('pulsante', 'Giro lento', S_ID + 'Ratchet/Ratchet1_Slow_rr1_Mid.wav'),
                                    c('pulsante', 'Giro veloce', S_ID + 'Ratchet/Ratchet1_Fast_rr1_Mid.wav')]),
    ]),
    dict(id='tamburo-a-fessura', nome='Tamburo a fessura', classe=I, famiglia='Percussioni in legno', pezzi=[
        pz('Tamburo a fessura', 'oggetto', [c('pulsante', 'Labbro acuto', S_ID + 'Slit Drum/LogDrumHi_MedM_v2_rr1_Sum.wav'),
                                            c('pulsante', 'Labbro grave', S_ID + 'Slit Drum/LogDrumLo_MedM_v2_rr1_Sum.wav')]),
    ]),
    dict(id='cajon', nome='Cajón', classe=I, famiglia='Percussioni in legno', pezzi=[
        pz('Cajón', 'oggetto', [c('pulsante', 'Bassa (al centro)', S_ID + 'Cajon/Cajon_hit1_f_rr1.wav'),
                                c('pulsante', 'Slap (in alto)', S_ID + 'Cajon/Cajon_hit3_f_rr1.wav'),
                                c('pulsante', 'Colpo leggero', S_ID + 'Cajon/Cajon_hit2_mp_rr1.wav')]),
    ], ritmo={'bpm': 95, 'battiti': 4, 'colpi': [[0, 0, 0], [1, 0, 1], [1.5, 0, 2], [2, 0, 0], [2.5, 0, 0], [3, 0, 1], [3.75, 0, 2], [4, 0, 0]]}),
    dict(id='triccheballacche', nome='Triccheballacche', classe=I, famiglia='Percussioni in legno', senza_suono=True, pezzi=[pz('Triccheballacche', 'oggetto', [])]),
    # ------------------------------------------------------------------ idiofoni: sonagli e raschiatori
    dict(id='maracas', nome='Maracas', classe=I, famiglia='Sonagli e raschiatori', pezzi=[
        pz('Maracas', 'oggetto', [c('pulsante', 'Colpo', 'k:70'), c('pulsante', 'Scossa (shaker)', S_ID + 'Shaker, Small/Mid_ShakerDouble_Down_rr1.wav')]),
    ], ritmo={'bpm': 110, 'battiti': 4, 'colpi': [[0, 0, 0], [0.5, 0, 0], [1, 0, 0], [1.5, 0, 0], [2, 0, 0], [2.5, 0, 0], [3, 0, 0], [3.5, 0, 0], [4, 0, 0]]}),
    dict(id='shaker', nome='Shaker', classe=I, famiglia='Sonagli e raschiatori', pezzi=[
        pz('Shaker', 'oggetto', [c('pulsante', 'Avanti', S_ID + 'Shaker, Small/Mid_ShakerHighFaster_Down_rr1.wav'),
                                 c('pulsante', 'Indietro', S_ID + 'Shaker, Small/Mid_ShakerHighFaster_Up_rr1.wav'),
                                 c('pulsante', 'Rullo', S_ID + 'Shaker, Small/Mid_Shaker_Roll_Fast_rr1.wav')]),
    ], ritmo={'bpm': 110, 'battiti': 4, 'colpi': [[0, 0, 0], [0.5, 0, 1], [1, 0, 0], [1.5, 0, 1], [2, 0, 0], [2.5, 0, 1], [3, 0, 0], [3.5, 0, 1], [4, 0, 0]]}),
    dict(id='cabasa', nome='Cabasa', classe=I, famiglia='Sonagli e raschiatori', pezzi=[
        pz('Cabasa', 'oggetto', [c('pulsante', 'Colpo', S_ID + 'Cabasa/Cabasa1_Hit_rr1_Mid.wav'),
                                 c('pulsante', 'Rotazione', S_ID + 'Cabasa/Cabasa1_Rub_v2_rr1_Mid.wav')]),
    ]),
    dict(id='guiro', nome='Güiro', classe=I, famiglia='Sonagli e raschiatori', pezzi=[
        pz('Güiro', 'oggetto', [c('pulsante', 'Raschiata lunga', S_ID + 'Guiro/Guiro_Slow_rr2_Mid.wav'),
                                c('pulsante', 'Raschiata media', S_ID + 'Guiro/Guiro_Med_rr1_Mid.wav'),
                                c('pulsante', 'Raschiata veloce', S_ID + 'Guiro/Guiro_Fast_rr1_Mid.wav'),
                                c('pulsante', 'Colpo', S_ID + 'Guiro/Guiro_Hit_rr1_Mid.wav')]),
    ]),
    dict(id='vibraslap', nome='Vibraslap', classe=I, famiglia='Sonagli e raschiatori', pezzi=[
        pz('Vibraslap', 'oggetto', [c('pulsante', 'Colpo', S_ID + 'Vibraslap/Legacy/vibraslap_rr1.wav')]),
    ]),
    dict(id='udu', nome='Udu', classe=I, famiglia='Percussioni del mondo', senza_suono=True, pezzi=[pz('Udu', 'oggetto', [])]),
    dict(id='scacciapensieri', nome='Scacciapensieri', classe=I, famiglia='Percussioni del mondo', senza_suono=True, pezzi=[pz('Scacciapensieri', 'oggetto', [])]),
    dict(id='eolifono', nome='Eolifono', classe=I, famiglia='Effetti', senza_suono=True, pezzi=[pz('Eolifono', 'oggetto', [])]),
]
