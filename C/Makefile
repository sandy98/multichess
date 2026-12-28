# Solo declaramos como PHONY lo que NO genera un archivo con ese nombre exacto
.PHONY: all clean install uninstall objects games game game_static game_dynamic libchess archive

CC       = gcc
CCXX     = g++
CFLAGS   = -O3 -Wall -fPIC
CXXFLAGS = -O3 -Wall -std=gnu++23
INCLUDES =
RLFLAGS  = -lreadline -lhistory -D_DEFAULT_SOURCE -D_XOPEN_SOURCE=600 -lncurses -ltinfo

# Directorios
OBJDIR = obj
BINDIR = bin
LIBDIR = lib

# Lista de objetos (simplifica las dependencias)
OBJS = $(OBJDIR)/position.o $(OBJDIR)/moves.o $(OBJDIR)/game.o  $(OBJDIR)/pgn.o $(OBJDIR)/eco.o

all: archive libchess games 

games: game game_static game_dynamic

# --- Regla General para Objetos ---
# Esto reemplaza a positionobj, movesobj y gameobj
$(OBJDIR)/%.o: src/%.c src/common.h
	$(CC) $(CFLAGS) -c $< -o $@

# --- Objetos específicos con dependencias extra ---
# Make es inteligente: sumará estas dependencias a la regla general de arriba
$(OBJDIR)/position.o: src/position.h
$(OBJDIR)/moves.o: src/position.h src/moves.h
$(OBJDIR)/game.o: src/position.h src/moves.h src/game.h
$(OBJDIR)/pgn.o: src/position.h src/moves.h src/game.h src/pgn.h
$(OBJDIR)/eco.o: src/position.h src/moves.h src/game.h src/pgn.h src/eco.h

# --- Binarios y Librerías ---
archive: $(LIBDIR)/libchess.a
$(LIBDIR)/libchess.a: $(OBJS)
	ar rcs $@ $^

libchess: $(LIBDIR)/libchess.so
$(LIBDIR)/libchess.so: $(OBJS)
	$(CC) $(OBJS) $(CFLAGS) -shared -o $@

game: $(BINDIR)/game
$(BINDIR)/game: src/partita.hpp src/main.cpp src/partita.cpp $(OBJS)
	$(CCXX) src/main.cpp src/partita.cpp $(OBJS) $(CXXFLAGS) $(INCLUDES) $(RLFLAGS) -o $@

game_static: $(BINDIR)/game_static
$(BINDIR)/game_static: src/partita.hpp src/main.cpp src/partita.cpp $(LIBDIR)/libchess.a
	$(CCXX) src/main.cpp src/partita.cpp $(LIBDIR)/libchess.a $(CXXFLAGS) $(INCLUDES) $(RLFLAGS) -o $@
	
game_dynamic: $(BINDIR)/game_dynamic
$(BINDIR)/game_dynamic: src/partita.hpp src/main.cpp src/partita.cpp $(LIBDIR)/libchess.so
	$(CCXX) src/main.cpp src/partita.cpp -L/usr/local/lib -lchess $(CXXFLAGS) $(INCLUDES) $(RLFLAGS) -o $@
    
clean:
	$(RM) $(LIBDIR)/* $(BINDIR)/* $(OBJDIR)/*.o

install: lib/libchess.so
	sudo cp lib/libchess.so /usr/local/lib/
	sudo ldconfig

uninstall:
	sudo rm /usr/local/lib/libchess.so
	sudo ldconfig
