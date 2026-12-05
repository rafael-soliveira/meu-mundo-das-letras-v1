"""Baixa o modelo Vosk pt-BR e VERIFICA o hash antes de extrair (executado no build da imagem)."""
import hashlib
import sys
import urllib.request
import zipfile

URL = "https://alphacephei.com/vosk/models/vosk-model-small-pt-0.3.zip"
SHA256 = "6e1ce909032e1afa7a88e68a3d628ecafff302bdf195befab308826c395e93b7"
DEST_ZIP = "/tmp/modelo.zip"
DEST_DIR = "/opt"

urllib.request.urlretrieve(URL, DEST_ZIP)
obtido = hashlib.sha256(open(DEST_ZIP, "rb").read()).hexdigest()
if obtido != SHA256:
    sys.exit(f"HASH DO MODELO DIFERENTE (esperado {SHA256}, obtido {obtido}): build abortado")
zipfile.ZipFile(DEST_ZIP).extractall(DEST_DIR)
print("modelo verificado e extraído")
