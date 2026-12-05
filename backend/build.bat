@echo off
setlocal
cd /d "%~dp0"

echo [1/3] Building and running Data Structure unit tests...
gcc -std=c11 -Wall -Wextra -O2 -Isrc tests\test_ds.c src\queue.c src\circular_queue.c src\priority_queue.c -o test_ds.exe
if %ERRORLEVEL% neq 0 exit /b 1
test_ds.exe
if %ERRORLEVEL% neq 0 exit /b 1

echo [2/3] Compiling Mongoose vendor object...
gcc -O2 -w -Dfseeko=fseek -Dftello=ftell -Ivendor -c vendor\mongoose.c -o mongoose.o
if %ERRORLEVEL% neq 0 exit /b 1

echo [3/3] Building SignalSense HTTP server (signalsense.exe)...
gcc -std=c11 -Wall -Wextra -O2 -Isrc -Ivendor src\queue.c src\circular_queue.c src\priority_queue.c src\intersection.c src\simulation.c src\json_out.c src\server.c mongoose.o -o signalsense.exe -lws2_32
if %ERRORLEVEL% neq 0 exit /b 1

echo Build succeeded! Run signalsense.exe to start the API server on port 8080.
endlocal
