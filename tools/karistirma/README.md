# Karıştırma worker'ı

`js/vendor/cubing-scramble/` bu klasördeki `worker-entry.js` dosyasından üretilir. cubing.js sürümünü yükseltmek
ya da giriş dosyasını değiştirmek için:

```sh
mkdir /tmp/cj && cd /tmp/cj && npm init -y && npm i cubing@0.66.0 esbuild
./node_modules/.bin/esbuild /path/to/rubikacademy/tools/karistirma/worker-entry.js --bundle --format=esm --splitting \
  --minify --target=es2020 --outdir=out --alias:cubing-chunks=./node_modules/cubing/dist/lib/cubing/chunks \
  --entry-names=worker --chunk-names=[name]-[hash]
rm -rf /path/to/rubikacademy/js/vendor/cubing-scramble/*.js && cp out/*.js /path/to/rubikacademy/js/vendor/cubing-scramble/
```

cubing.js sürümü değişirse `worker-entry.js` içindeki parça (chunk) adlarını yeni sürümdekilerle güncelle.

**Dikkat:** tohumlu karıştırmalar (odalar, haftalık) bu koda bağlıdır. cubing.js sürümünü ya da `worker-entry.js`
içindeki tohum hesabını değiştirmek, aynı tohumun farklı karıştırma vermesine yol açabilir. Bir odadaki herkesin aynı
karıştırmayı görmesi için yükseltmeden sonra yeni odalara yeni bir tohum öneki ver (`js/oda-kit.js`, `SEED_V2`).
