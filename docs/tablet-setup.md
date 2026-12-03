# Configurar o tablet (uma única vez)

O app roda no **PC** (Docker). O tablet abre o app pelo Wi‑Fi de casa e o instala
como um aplicativo. O navegador exige **HTTPS** para liberar microfone e instalação,
então o tablet precisa confiar no certificado que o PC gera.

## 1. No PC

1. Abra o Docker Desktop.
2. Descubra o IP do PC: `ipconfig` → "Endereço IPv4" do Wi‑Fi (ex.: `192.168.0.103`).
3. Copie `.env.example` para `.env` e coloque esse IP em `HOST_IP`.
4. Suba o app: `docker compose up -d --build`
5. Se o Windows perguntar, **permita** o acesso do Docker nas portas 80 e 443 na rede privada.

> Dica: reserve esse IP para o PC no roteador. Se o IP mudar, atualize `HOST_IP`
> e rode `docker compose up -d` — e refaça o passo 2 abaixo (o certificado é por IP).

## 2. No tablet (Android + Chrome)

1. Conecte o tablet ao **mesmo Wi‑Fi** do PC.
2. No Chrome, abra `http://<IP-do-PC>/ca.crt` (HTTP, sem "s"). O arquivo
   `mundo-das-letras-ca.crt` será baixado.
3. **Configurações → Segurança e privacidade → Mais configurações de segurança →
   Instalar de armazenamento do dispositivo → Certificado de CA**, escolha o arquivo
   baixado e confirme o aviso. (Os nomes variam um pouco conforme a marca do tablet;
   o Android pede PIN ou senha de tela para instalar certificados.)
4. No Chrome, abra `https://<IP-do-PC>`. O cadeado deve aparecer sem avisos.
5. Menu do Chrome (⋮) → **Instalar app** / **Adicionar à tela inicial**.
6. Abra o app pelo ícone e entre em **Diagnóstico do aparelho**: todos os itens devem
   estar ✅, exceto "Reconhecimento de voz" (disponível só a partir do marco M4).

## 3. Uso diário

- As atividades funcionam **sem internet** depois da primeira abertura.
- O PC precisa estar ligado e no Wi‑Fi para: salvar o progresso no painel dos pais
  (o tablet guarda localmente e sincroniza depois) e reconhecimento de voz.

## Segurança

- O certificado só vale para a rede de casa e foi gerado no seu PC. Nada sai de casa.
- Para remover: Configurações do Android → Segurança → Credenciais do usuário.
