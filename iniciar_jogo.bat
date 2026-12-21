@echo off
cd /d "%~dp0"
echo Iniciando servidor do Antimathera...
call npm run dev -- --open
echo.
echo O servidor foi encerrado. Pressione qualquer tecla para fechar.
pause
