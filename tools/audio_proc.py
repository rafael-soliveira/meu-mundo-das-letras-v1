"""Pós-processamento dos áudios de TTS: corta silêncio e normaliza o volume.

O serviço de TTS devolve ~1-1,5 s de silêncio no final de cada fala (mesmo para uma
sílaba de 0,3 s). Sem o corte, "BO... LA... BOLA" arrasta e o fim do áudio só é
sinalizado ~1,4 s depois da fala. O volume também varia muito entre arquivos.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np

PROC_VERSION = 1          # aumente ao mudar o processamento: força reprocessar todos
LIMIAR_REL = 0.02         # fração do pico considerada "fala" (baixa: preserva o "s" final)
LIMIAR_ABS = 0.006
JANELA_S = 0.005
MARGEM_INI_S = 0.05
MARGEM_FIM_S = 0.15       # respiro depois da fala
FADE_FIM_S = 0.05
PICO_ALVO = 0.89
GANHO_MAX = 4.0           # não amplifica ruído de arquivos quase mudos


def processar(origem: Path, destino: Path) -> float:
    """Lê `origem` (mp3), corta silêncio, normaliza e grava `destino` (mp3). Devolve a duração (s)."""
    import lameenc
    import miniaudio

    d = miniaudio.mp3_read_file_f32(str(origem))
    x = np.asarray(d.samples, dtype=np.float32)
    sr, ch = d.sample_rate, d.nchannels
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)

    pico = float(np.abs(x).max()) if len(x) else 0.0
    if pico < 1e-4:
        raise ValueError(f"{origem.name}: áudio mudo")

    w = max(1, int(sr * JANELA_S))
    n = len(x) // w
    rms = np.sqrt((x[: n * w].reshape(n, w) ** 2).mean(axis=1))
    ativo = np.where(rms > max(LIMIAR_ABS, rms.max() * LIMIAR_REL))[0]
    if len(ativo) == 0:
        raise ValueError(f"{origem.name}: nenhuma fala detectada")

    ini = max(0, int(ativo[0] * w - MARGEM_INI_S * sr))
    fim = min(len(x), int((ativo[-1] + 1) * w + MARGEM_FIM_S * sr))
    y = x[ini:fim].copy()

    fade = min(len(y), int(FADE_FIM_S * sr))
    y[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)

    ganho = min(GANHO_MAX, PICO_ALVO / float(np.abs(y).max()))
    y = np.clip(y * ganho, -1.0, 1.0)

    pcm = (y * 32767).astype("<i2").tobytes()
    enc = lameenc.Encoder()
    enc.set_bit_rate(64)
    enc.set_in_sample_rate(sr)
    enc.set_channels(1)
    enc.set_quality(2)
    mp3 = enc.encode(pcm) + enc.flush()

    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(mp3)
    return len(y) / sr
