#!/usr/bin/env bash
# Robô do DJEN no SERVIDOR (Linux: Locaweb VPS/Cloud, Ubuntu/Debian) — 8.82
# Uso (como root):  sudo bash instalar-servidor.sh CODIGO
#   CODIGO = 6 letras gerado no painel: Configurações › Pessoas e acessos › Assistente do WhatsApp Web › Gerar código
# O que faz: instala o Node.js 20 se faltar, copia o robô para /opt/robo-araujo, testa se o CNJ aceita a internet do servidor,
# ativa o aparelho e cria o serviço "robo-araujo" (liga sozinho com o servidor e volta sozinho se cair).
set -euo pipefail
CODIGO="${1:-}"
DIR=/opt/robo-araujo
ORIGEM="$(cd "$(dirname "$0")" && pwd)"
if [ "$(id -u)" != "0" ]; then echo "Rode como root: sudo bash instalar-servidor.sh CODIGO"; exit 1; fi
if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  echo "Instalando o Node.js 20..."
  if command -v apt-get >/dev/null 2>&1; then
    apt-get update -y && apt-get install -y ca-certificates curl
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
  elif command -v dnf >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_20.x | bash -
    dnf install -y nodejs
  else
    echo "Instale o Node.js 18 ou mais novo e rode de novo."; exit 1
  fi
fi
id robo-araujo >/dev/null 2>&1 || useradd --system --home "$DIR" --shell /usr/sbin/nologin robo-araujo
mkdir -p "$DIR"
cp "$ORIGEM/robo.mjs" "$DIR/robo.mjs"
cp "$ORIGEM/LEIA.txt" "$DIR/LEIA.txt" 2>/dev/null || true
chown -R robo-araujo:robo-araujo "$DIR"; chmod 750 "$DIR"
# fuso de Brasília no relógio do servidor (só para o registro ficar legível; o robô já calcula pelo fuso certo)
command -v timedatectl >/dev/null 2>&1 && timedatectl set-timezone America/Sao_Paulo || true
echo "Testando se o CNJ (DJEN) aceita a internet deste servidor..."
if ! sudo -u robo-araujo node "$DIR/robo.mjs" testar; then
  echo ""
  echo "ATENÇÃO: o CNJ recusou este servidor. O robô NÃO vai conseguir ler o DJEN daqui."
  echo "Fale com o suporte do painel (pode ser preciso uma saída de internet brasileira para o robô)."
  exit 2
fi
if [ ! -f "$DIR/chave.json" ]; then
  if [ -z "$CODIGO" ]; then read -r -p "Código de 6 letras gerado no painel: " CODIGO; fi
  sudo -u robo-araujo env ROBO_MODO=servidor node "$DIR/robo.mjs" ativar "$CODIGO"
fi
chmod 600 "$DIR/chave.json"
cat > /etc/systemd/system/robo-araujo.service <<UNIT
[Unit]
Description=Robo do DJEN (painel juridico)
After=network-online.target
Wants=network-online.target

[Service]
User=robo-araujo
WorkingDirectory=$DIR
Environment=ROBO_MODO=servidor
ExecStart=$(command -v node) $DIR/robo.mjs
Restart=always
RestartSec=60
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$DIR
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now robo-araujo
sudo -u robo-araujo env ROBO_MODO=servidor node "$DIR/robo.mjs" agora || true
echo ""
echo "Pronto. O robô está ligado (serviço robo-araujo)."
echo "  Ver o que ele fez:   tail -n 50 $DIR/robo.log"
echo "  Situação:            systemctl status robo-araujo"
echo "  Desligar:            systemctl disable --now robo-araujo   (ou 'Desligar' o aparelho no painel)"
