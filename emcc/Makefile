.PHONY: all clean

all: chess.js simplechess.wasm

chess.js: chess4js.c \
	../C/src/position.c \
	../C/src/moves.c \
	../C/src/game.c \
	../C/src/pgn.c 

	@echo "Making chess.js"
	emcc -D__EMCC__ \
	chess4js.c ../C/src/position.c ../C/src/moves.c ../C/src/game.c ../C/src/pgn.c \
	-o chess.js \
	-s EXPORTED_RUNTIME_METHODS='["FS", "ccall", "cwrap", "UTF8ToString"]' \
	-s ALLOW_MEMORY_GROWTH=1 \
	-s FORCE_FILESYSTEM=1 \
	-s EXPORT_ES6=1 -s MODULARIZE=1 -s EXPORT_NAME="chessModuleCreator"

simplechess.wasm: ../C/src/position.c ../C/src/moves.c ../C/src/game.c ../C/src/pgn.c 
	@echo "Making simplechess.wasm"
	emcc --no-entry -D__EMCC__ \
	../C/src/position.c ../C/src/moves.c ../C/src/game.c ../C/src/pgn.c \
	-o simplechess.wasm \
	-s EXPORTED_RUNTIME_METHODS='["FS", "ccall", "cwrap", "UTF8ToString"]' \
	-s ALLOW_MEMORY_GROWTH=1 \
 	-s FORCE_FILESYSTEM=1

clean:
	$(RM) chess.js chess.wasm simplechess.wasm