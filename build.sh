set -eu
mkdir -p public
cat v15-parts/part-* > public/index.html
printf '%s  %s\n' a5c331c03adbe11aa6591f9267e2e9c9204395725fc24310d10141c7bd125b95 public/index.html | sha256sum -c -
