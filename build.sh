set -eu
mkdir -p public
cat parts/part-* > public/index.html
printf '%s  %s\n' 682172eb8b0863347cda6d330aab3d1927ebfe3192693a4c0697f504ce47eccc public/index.html | sha256sum -c -
