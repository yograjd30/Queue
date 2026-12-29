CC ?= gcc
CFLAGS = -std=c11 -Wall -Wextra -O2 -Isrc -Ivendor

ifeq ($(OS),Windows_NT)
  EXE_EXT = .exe
  LDFLAGS = -lws2_32
else
  EXE_EXT =
  LDFLAGS = -lpthread
endif

DS_SRCS = src/queue.c src/circular_queue.c src/priority_queue.c
SIM_SRCS = $(DS_SRCS) src/intersection.c src/simulation.c
SRV_SRCS = $(SIM_SRCS) src/json_out.c src/server.c

.PHONY: all test test-san server clean

all: test server

test_ds$(EXE_EXT): tests/test_ds.c $(DS_SRCS)
	$(CC) $(CFLAGS) -o $@ $^

sim_cli$(EXE_EXT): tests/test_sim_cli.c $(SIM_SRCS)
	$(CC) $(CFLAGS) -o $@ $^

mongoose.o: vendor/mongoose.c vendor/mongoose.h
	$(CC) -O2 -w -Dfseeko=fseek -Dftello=ftell -Ivendor -c vendor/mongoose.c -o $@

signalsense$(EXE_EXT): $(SRV_SRCS) mongoose.o
	$(CC) $(CFLAGS) -o $@ $^ $(LDFLAGS)

test: test_ds$(EXE_EXT) sim_cli$(EXE_EXT)
	./test_ds$(EXE_EXT)
	./sim_cli$(EXE_EXT)

test-san:
	$(CC) $(CFLAGS) -fsanitize=address,undefined -g -o test_ds_san$(EXE_EXT) tests/test_ds.c $(DS_SRCS)
	./test_ds_san$(EXE_EXT)
	$(CC) $(CFLAGS) -fsanitize=address,undefined -g -o sim_cli_san$(EXE_EXT) tests/test_sim_cli.c $(SIM_SRCS)
	./sim_cli_san$(EXE_EXT)

server: signalsense$(EXE_EXT)

clean:
	rm -f test_ds test_ds.exe signalsense signalsense.exe sim_cli sim_cli.exe test_ds_san test_ds_san.exe sim_cli_san sim_cli_san.exe mongoose.o
