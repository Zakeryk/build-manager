#!/bin/zsh -l
# View-only link for people on the same wifi. Close this window to stop sharing.
cd "${0:A:h}"
exec env BM_SHARE=1 BM_PORT=8791 node server.mjs
