# Phonibee — web version

Free web host for the Phonibee booklet QR codes (Mr. Mohamed Gamal).
Scanning a lesson QR opens `https://oxgemy.github.io/english/phonibee/?l=<level>-<lesson>`:
on Android it first tries the installed Phonibee app (`phonibee://lesson/...`),
then falls back to the same lesson in the browser. Audio and images load
lazily in chunks so the lesson opens fast.
