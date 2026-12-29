#!/bin/zsh -l
cd "${0:A:h}"
curl -s -o /dev/null http://127.0.0.1:8790/ && { open http://127.0.0.1:8790; exit; }
(sleep 1; open http://127.0.0.1:8790) &
exec node server.mjs
