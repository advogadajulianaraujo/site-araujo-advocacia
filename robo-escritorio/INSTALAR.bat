@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo  Robo do escritorio - Araujo Advocacia (TRT12 e DJEN)
echo ============================================================
where node >nul 2>nul
if errorlevel 1 (
  echo Falta o Node.js. Baixe a versao LTS em https://nodejs.org , instale e rode este arquivo de novo.
  pause
  exit /b 1
)
set /p CODIGO=Digite o codigo de 6 letras gerado no painel: 
node robo.mjs ativar %CODIGO%
if errorlevel 1 ( pause & exit /b 1 )
node robo.mjs agora
echo @echo off> "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\robo-araujo.bat"
echo cd /d "%~dp0">> "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\robo-araujo.bat"
echo start "Robo Araujo" /min node robo.mjs>> "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\robo-araujo.bat"
start "Robo Araujo" /min node robo.mjs
echo.
echo Pronto. O robo fica ligado (janela minimizada) e liga sozinho quando o computador for ligado.
pause
