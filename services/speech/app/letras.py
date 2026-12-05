"""Nomes de letras aceitos pelo reconhecedor.

Só entram as formas que SOAM como o nome da letra. Formas curtas e comuns da língua ("de", "ce",
"te", "que", "ve") ficam de fora de propósito: com uma gramática restrita, o reconhecedor tende a
encaixar ruído nelas, e "dê" /de/ não é o "de" /dʒi/ de "casa de papel".

LIMITAÇÃO MEDIDA: o modelo vosk-model-small-pt-0.3 NÃO tem no vocabulário as palavras
"éfe/efe" (F), "gê" (G), "ene/êne" (N) e "dáblio" (W), e não aceita palavras novas. Essas 4 letras
não podem ser reconhecidas por nome com este modelo; o serviço as omite de `letras` em /speech/health
e o app não pede para a criança falá-las. (Plano: segundo motor, faster-whisper, no marco M4.)
"""

NOMES_ACEITOS: dict[str, list[str]] = {
    "a": ["a", "á"],
    "b": ["bê"],
    "c": ["cê", "sê"],
    "d": ["dê"],
    "e": ["é", "ê"],
    "f": ["efe", "éfe"],
    "g": ["gê", "jê"],
    "h": ["agá"],
    "i": ["i"],
    "j": ["jota"],
    "k": ["cá"],
    "l": ["ele", "éle"],
    "m": ["eme"],
    "n": ["ene", "êne"],
    "o": ["ó", "ô"],
    "p": ["pê"],
    "q": ["quê"],
    "r": ["erre"],
    "s": ["esse"],
    "t": ["tê"],
    "u": ["u"],
    "v": ["vê"],
    "w": ["dáblio", "dábliu"],
    "x": ["xis"],
    "y": ["ípsilon"],
    "z": ["zê"],
}

# Letras que o modelo tem no vocabulário mas que, MEDIDO com áudio das próprias letras (tests/),
# ele NÃO reconhece de forma confiável: O foi ouvido como "á", P como "tê", Z como "vê", R não foi
# ouvido e X foi reconhecido em só 2 de 12 tentativas com o MESMO áudio (o Vosk não é
# determinístico). Fora da lista de letras faladas, em vez de fingir que funcionam.
# Limitação conhecida: Z e P soam como V e T para este modelo; se a criança disser "zê" quando se
# pede "vê" (ou "pê" quando se pede "tê"), o reconhecimento pode aceitar. Por isso a fala nunca
# vale estrela nem bloqueia o avanço.
EXCLUIDAS: set[str] = {"o", "p", "r", "x", "z"}
