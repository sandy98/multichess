# Lista de subdirectorios con Makefiles
SUBDIRS = emcc C

.PHONY: all clean install uninstall $(SUBDIRS)

# El objetivo por defecto llama a todos los subdirectorios
all: $(SUBDIRS)

# Regla para entrar en cada directorio y ejecutar su make
$(SUBDIRS):
	$(MAKE) -C $@

# Reglas globales que disparan las reglas correspondientes en los hijos
clean:
	for dir in $(SUBDIRS); do $(MAKE) -C $$dir clean; done

install:
	$(MAKE) -C C install

uninstall:
	$(MAKE) -C C uninstall
