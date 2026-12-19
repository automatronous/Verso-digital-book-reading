#!/usr/bin/env bash
# Optional public compatibility inputs. Keep source licences with each original.
set -euo pipefail
mkdir -p .cache/books
cd .cache/books
fetch_book(){
 if [[ ! -f "$2" ]];then
   curl --fail --location --retry 2 "$1" -o "$2.part"
   mv "$2.part" "$2"
 fi
}
g=https://www.gutenberg.org
for book in 11:alice 1342:pride 2701:whale 2600:war; do
 id=${book%:*}
 fetch_book "$g/cache/epub/$id/pg$id-images-3.epub" "${book#*:}.epub"
done
fetch_book "$g/files/33283/33283-pdf.pdf" calculus.pdf
samples=https://github.com/IDPF/epub3-samples/releases/download/20230704
for name in cole-voyage-of-life wasteland-woff haruko-html-jpeg; do
 target=$name
 if [[ "$name" == haruko-html-jpeg ]];then target=fixed;fi
 fetch_book "$samples/$name.epub" "$target.epub"
done
gov=https://www.govinfo.gov/content/pkg
fetch_book "$gov/FR-2025-01-02/pdf/FR-2025-01-02.pdf" columns.pdf
fetch_book "$gov/STATUTE-1/pdf/STATUTE-1-Pg1.pdf" short.pdf
fetch_book "$gov/STATUTE-1/pdf/STATUTE-1.pdf" scan.pdf
