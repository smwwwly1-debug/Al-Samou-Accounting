@echo off
chcp 65001 >nul
title السمعو للمحاسبة والمستودعات
cd /d "%~dp0"
if not exist "dist\index.html" (
 echo لم يتم العثور على dist\index.html. شغّل عملية البناء أولاً.
 pause
 exit /b 1
)
start "" "%~dp0dist\index.html"
echo إذا لم يفتح البرنامج، افتح dist\index.html يدوياً.
pause
