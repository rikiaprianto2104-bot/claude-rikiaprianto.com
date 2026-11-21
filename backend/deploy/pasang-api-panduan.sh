#!/usr/bin/env bash
# ============================================================================
#  pasang-api-panduan.sh — memasang/memperbarui API akses Panduan Claude x Meta Ads
#                          di VPS lewat SSH (kredensial dari .env, sama seperti
#                          deploy.sh; pengguna non-root memakai sudo).
#
#  Jalankan dari folder app-main:   bash backend/deploy/pasang-api-panduan.sh
#
#  Yang dilakukan (aman diulang):
#    1. membuat pengguna sistem fmvd-panduan + folder /var/lib/fmvd-panduan
#    2. menyalin panduan_api.py dan explorer_api.py (fungsi sandi bersama) ke /opt/fmvd-panduan
#    3. membuat /etc/fmvd-panduan.env HANYA bila belum ada: login pengelola DISALIN dari
#       /etc/fmvd-explorer.env (sandi yang sama dengan halaman invoice Explorer) dan
#       kunci HMAC acak baru dibuat di server. Tidak ada kata sandi yang dicetak.
#    4. membangun isi terkunci (prompt.json + sistem-iklan.zip) di komputer ini lalu
#       menaruhnya HANYA di /var/lib/fmvd-panduan/konten (bukan folder web)
#    5. memasang & menyalakan layanan systemd fmvd-panduan
#
#  TIDAK dilakukan di sini: nginx. Jalankan bash backend/deploy/pasang-nginx-panduan.sh.
# ============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
[[ -f .env ]] || { echo "ERROR: .env tidak ditemukan di $ROOT" >&2; exit 1; }
set -a; . ./.env; set +a
: "${SFTP_HOST:?}" "${SFTP_PORT:?}" "${SFTP_USER:?}" "${SFTP_KEY:?}"

SSH=(ssh -p "$SFTP_PORT" -i "$SFTP_KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=20 -o ServerAliveInterval=10 -o ServerAliveCountMax=3)
REMOTE="$SFTP_USER@$SFTP_HOST"
RSUDO=""
[[ "${SFTP_SUDO:-0}" == "1" ]] && RSUDO="sudo "

echo "==> [1/5] Menyiapkan pengguna dan folder"
"${SSH[@]}" "$REMOTE" "
  id fmvd-panduan >/dev/null 2>&1 || ${RSUDO}useradd --system --home /var/lib/fmvd-panduan --shell /usr/sbin/nologin fmvd-panduan
  ${RSUDO}install -d -o fmvd-panduan -g fmvd-panduan -m 750 /var/lib/fmvd-panduan /var/lib/fmvd-panduan/konten
  ${RSUDO}install -d -o root -g root -m 755 /opt/fmvd-panduan
"

echo "==> [2/5] Menyalin kode API"
"${SSH[@]}" "$REMOTE" 'rm -rf /tmp/fmvd-panduan-upload && mkdir -m 700 /tmp/fmvd-panduan-upload'
tar -C backend -cf - panduan_api.py explorer_api.py | "${SSH[@]}" "$REMOTE" 'tar -C /tmp/fmvd-panduan-upload -xf -'
"${SSH[@]}" "$REMOTE" "${RSUDO}install -o root -g root -m 644 /tmp/fmvd-panduan-upload/*.py /opt/fmvd-panduan/ && rm -rf /tmp/fmvd-panduan-upload"

echo "==> [3/5] Berkas lingkungan"
if "${SSH[@]}" "$REMOTE" "${RSUDO}test -f /etc/fmvd-panduan.env"; then
  echo "    sudah ada, tidak diubah"
else
  "${SSH[@]}" "$REMOTE" "
    set -eu
    ${RSUDO}grep -E '^FMVD_ADMIN_(USER|HASH)=' /etc/fmvd-explorer.env > /tmp/fmvd-panduan.env
    [ \$(wc -l < /tmp/fmvd-panduan.env) -eq 2 ] || { echo 'ERROR: login admin Explorer tidak ditemukan' >&2; rm -f /tmp/fmvd-panduan.env; exit 1; }
    printf 'FMVD_PANDUAN_RAHASIA=%s\nFMVD_DB=/var/lib/fmvd-panduan/akses.db\nFMVD_PANDUAN_KONTEN=/var/lib/fmvd-panduan/konten\nFMVD_HOST=127.0.0.1\nFMVD_PORT=8789\n' \"\$(python3 -c 'import secrets;print(secrets.token_hex(32))')\" >> /tmp/fmvd-panduan.env
    ${RSUDO}install -o root -g root -m 600 /tmp/fmvd-panduan.env /etc/fmvd-panduan.env
    rm -f /tmp/fmvd-panduan.env
  "
  echo "    dibuat (login pengelola = login admin Explorer)"
fi

echo "==> [4/5] Isi terkunci"
python backend/buat_konten_panduan.py --keluar backend/_konten_panduan
"${SSH[@]}" "$REMOTE" 'rm -rf /tmp/fmvd-panduan-konten && mkdir -m 700 /tmp/fmvd-panduan-konten'
tar -C backend/_konten_panduan -cf - prompt.json sistem-iklan.zip | "${SSH[@]}" "$REMOTE" 'tar -C /tmp/fmvd-panduan-konten -xf -'
"${SSH[@]}" "$REMOTE" "
  ${RSUDO}install -o fmvd-panduan -g fmvd-panduan -m 640 /tmp/fmvd-panduan-konten/prompt.json /var/lib/fmvd-panduan/konten/prompt.json
  ${RSUDO}install -o fmvd-panduan -g fmvd-panduan -m 640 /tmp/fmvd-panduan-konten/sistem-iklan.zip /var/lib/fmvd-panduan/konten/sistem-iklan.zip
  rm -rf /tmp/fmvd-panduan-konten
"

echo "==> [5/5] Layanan systemd"
"${SSH[@]}" "$REMOTE" "cat > /tmp/fmvd-panduan.service && ${RSUDO}install -o root -g root -m 644 /tmp/fmvd-panduan.service /etc/systemd/system/fmvd-panduan.service && rm -f /tmp/fmvd-panduan.service" < backend/deploy/fmvd-panduan.service
"${SSH[@]}" "$REMOTE" "${RSUDO}systemctl daemon-reload && ${RSUDO}systemctl enable fmvd-panduan >/dev/null 2>&1 && ${RSUDO}systemctl restart fmvd-panduan && sleep 1 && ${RSUDO}systemctl is-active fmvd-panduan && curl -s http://127.0.0.1:8789/api/panduan/health"
echo
echo "SELESAI. Langkah berikutnya: bash backend/deploy/pasang-nginx-panduan.sh lalu deploy web."
