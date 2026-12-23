@echo off
rem Serves this folder to this computer only, and opens the game. Close the window to stop.
start "" http://127.0.0.1:8000/
python -m http.server 8000 --bind 127.0.0.1 --directory "%~dp0."
