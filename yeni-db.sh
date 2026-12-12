#!/bin/bash
# Geliştirme: temiz bir veritabanı kurar (docker'daki mico-usta-node-pg kabında). Kullanım: bash yeni-db.sh [veritabanı_adı]
AD=${1:-mico_final_test}
docker exec mico-usta-node-pg psql -U postgres -q -c "DROP DATABASE IF EXISTS $AD" -c "CREATE DATABASE $AD"
for f in backend/sql/[0-9][0-9]_*.sql; do docker exec -i mico-usta-node-pg psql -U postgres -d $AD -v ON_ERROR_STOP=1 -q < $f || exit 1; done
echo "$AD hazır"
