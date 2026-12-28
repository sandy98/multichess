RLFLAGS = -lreadline -lhistory -D_DEFAULT_SOURCE -D_XOPEN_SOURCE=600 -lncurses -ltinfo

all:
		gcc rl.c $(RLFLAGS) -o rl_gcc
		tcc rl.c $(RLFLAGS) -o rl_tcc
		clang rl.c $(RLFLAGS) -o rl_clang

