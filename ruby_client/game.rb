#!/usr/bin/env ruby
# frozen_string_literal: true

require "fiddle"
require "fiddle/import"
require "readline"

module ChessLib
  extend Fiddle::Importer

  DEFAULT_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

  LOCAL_LIB = File.expand_path("../C/lib/libchess.so", __dir__)
  LIB_PATH = File.exist?("/usr/local/lib/libchess.so") ? "/usr/local/lib/libchess.so" : LOCAL_LIB

  dlload LIB_PATH

  extern "const char* version()"
  extern "void* init_game(const char*)"
  extern "void free_game(void*)"
  extern "void safe_free(void*)"
  extern "void* from_pgn(const char*)"
  extern "void* load_moves(const char*)"

  extern "unsigned char move(void*, const char*)"
  extern "int game_length(void*)"
  extern "void* game_position(void*, unsigned int)"
  extern "int possibleMovesCount(void*)"

  extern "const char* get_game_header(void*, const char*)"
  extern "unsigned char set_game_header(void*, const char*, const char*)"
  extern "const char* get_result_string(void*)"
  extern "const char* classify_game(void*)"

  extern "unsigned char check(void*)"
  extern "unsigned char checkmate(void*)"
  extern "unsigned char stalemate(void*)"
  extern "unsigned char is_draw(void*)"
  extern "unsigned char can_be_draw(void*)"
  extern "unsigned char is_defined(void*)"
  extern "unsigned char is_threefold_repetition(void*)"
  extern "unsigned char is_fivefold_repetition(void*)"
  extern "unsigned char is_50_moves_rule(void*)"
  extern "unsigned char is_75_moves_rule(void*)"
  extern "unsigned char lowmaterial(void*)"

  extern "void resign(void*, char)"
  extern "void forfeit_on_time(void*, char)"
  extern "char resigned(void*)"
  extern "char timedout(void*)"

  extern "void* position2fen(void*)"
  extern "void* fen_by_number(void*, int)"
  extern "const char* san_by_number(void*, int)"
  extern "char activeColor_by_number(void*, int)"
  extern "void* to_pgn(void*)"
  extern "void* game_label(void*)"
  extern "void* game_moves(void*)"

  extern "void* sprintPosition(void*)"
  extern "void* sprintPositionFlipped(void*)"
  extern "void printGamePosition(void*, int)"
  extern "void printGamePositionFlipped(void*, int)"

  def self.consume_c_string(ptr)
    return "" if ptr.nil? || ptr.null?

    str = ptr.to_s.force_encoding(Encoding::UTF_8)
    safe_free(ptr)
    str
  end

  def self.borrow_c_string(ptr)
    return "" if ptr.nil? || ptr.null?

    ptr.to_s.force_encoding(Encoding::UTF_8)
  end

  def self.chess_version
    borrow_c_string(version)
  end
end

class ChessGame
  RESULTS = ["*", "1-0", "0-1", "1/2-1/2"].freeze

  attr_reader :flipped

  def self.from_pgn(pgn, show: false)
    ptr = ChessLib.from_pgn(pgn)
    return nil if ptr.nil? || ptr.null?

    new(nil, ptr: ptr, show: show)
  end

  def self.load_moves(moves, show: false)
    ptr = ChessLib.load_moves(moves)
    return nil if ptr.nil? || ptr.null?

    new(nil, ptr: ptr, show: show)
  end

  def initialize(fen = nil, ptr: nil, show: true)
    @flipped = false
    @ptr = ptr || ChessLib.init_game(fen)
    raise "Failed to initialize ChessGame" if @ptr.nil? || @ptr.null?

    raw_ptr = @ptr
    @finalizer_box = [raw_ptr]
    ObjectSpace.define_finalizer(self, self.class.make_finalizer(@finalizer_box))
    show_last_position if show
  end

  def self.make_finalizer(box)
    proc do
      ptr = box[0]
      if ptr && !ptr.null?
        ChessLib.free_game(ptr)
        box[0] = nil
      end
    end
  end

  def free
    return unless @ptr && !@ptr.null?

    ChessLib.free_game(@ptr)
    @ptr = nil
    @finalizer_box[0] = nil
  end

  def length
    return 0 unless @ptr && !@ptr.null?

    ChessLib.game_length(@ptr)
  end
  alias size length

  def flip
    @flipped = !@flipped
    show_last_position
  end

  def flipped=(value)
    @flipped = !!value
    show_last_position
  end

  def position(index = -1)
    ensure_alive!
    ChessLib.game_position(@ptr, normalize_index(index))
  end

  def possible_moves_count(index = -1)
    ChessLib.possibleMovesCount(position(index))
  end

  def fen(index = -1)
    ensure_alive!
    ChessLib.consume_c_string(ChessLib.fen_by_number(@ptr, normalize_index(index)))
  end
  alias fen_at fen

  def san(index = -1)
    ensure_alive!
    ChessLib.borrow_c_string(ChessLib.san_by_number(@ptr, normalize_index(index)))
  end
  alias san_at san

  def active_color(index = -1)
    ensure_alive!
    c = ChessLib.activeColor_by_number(@ptr, normalize_index(index))
    c == 0 ? "" : c.chr
  end
  alias active_color_at active_color

  def check?
    @ptr ? ChessLib.check(@ptr) != 0 : false
  end

  def checkmate?
    @ptr ? ChessLib.checkmate(@ptr) != 0 : false
  end

  def stalemate?
    @ptr ? ChessLib.stalemate(@ptr) != 0 : false
  end

  def draw?
    @ptr ? ChessLib.is_draw(@ptr) != 0 : false
  end

  def can_be_draw?
    @ptr ? ChessLib.can_be_draw(@ptr) != 0 : false
  end

  def defined?
    @ptr ? ChessLib.is_defined(@ptr) != 0 : false
  end

  def threefold_repetition?
    @ptr ? ChessLib.is_threefold_repetition(@ptr) != 0 : false
  end

  def fivefold_repetition?
    @ptr ? ChessLib.is_fivefold_repetition(@ptr) != 0 : false
  end

  def fifty_moves_rule?
    @ptr ? ChessLib.is_50_moves_rule(@ptr) != 0 : false
  end

  def seventyfive_moves_rule?
    @ptr ? ChessLib.is_75_moves_rule(@ptr) != 0 : false
  end

  def low_material?
    @ptr ? ChessLib.lowmaterial(@ptr) != 0 : false
  end

  def resigned
    return "" unless @ptr

    c = ChessLib.resigned(@ptr)
    c == 0 ? "" : c.chr
  end

  def timed_out
    return "" unless @ptr

    c = ChessLib.timedout(@ptr)
    c == 0 ? "" : c.chr
  end

  def result
    return "*" unless @ptr

    ChessLib.borrow_c_string(ChessLib.get_result_string(@ptr))
  end

  def pgn
    return "" unless @ptr

    ChessLib.consume_c_string(ChessLib.to_pgn(@ptr))
  end

  def label
    return "" unless @ptr

    ChessLib.consume_c_string(ChessLib.game_label(@ptr))
  end

  def eco
    return "" unless @ptr

    ChessLib.borrow_c_string(ChessLib.classify_game(@ptr))
  end

  def get_header(label_name)
    return "" unless @ptr

    ChessLib.borrow_c_string(ChessLib.get_game_header(@ptr, label_name.to_s))
  end

  def set_header(label_name, value)
    return false unless @ptr

    ChessLib.set_game_header(@ptr, label_name.to_s, value.to_s) != 0
  end

  def move(san_move, show: true)
    ensure_alive!
    ok = ChessLib.move(@ptr, san_move.to_s) != 0
    if !ok
      puts "\nInvalid move: #{san_move}" if show
    elsif show
      show_last_position
    end
    ok
  end

  def resign(colour)
    return unless @ptr && colour && !colour.to_s.empty?

    ChessLib.resign(@ptr, colour.to_s.ord)
  end

  def forfeit_on_time(colour)
    return unless @ptr && colour && !colour.to_s.empty?

    ChessLib.forfeit_on_time(@ptr, colour.to_s.ord)
  end

  def sprint_position(index = -1)
    pos = position(index)
    ptr = @flipped ? ChessLib.sprintPositionFlipped(pos) : ChessLib.sprintPosition(pos)
    ChessLib.consume_c_string(ptr)
  end

  def show_position(index = -1)
    ensure_alive!
    idx = normalize_index(index)
    if @flipped
      ChessLib.printGamePositionFlipped(@ptr, idx)
    else
      ChessLib.printGamePosition(@ptr, idx)
    end
    puts "\n   #{san(idx)} / FEN after move #{idx}: #{fen(idx)}"
  end

  def show_last_position
    if length == 0
      puts "No positions in the game."
      return
    end
    show_position(length - 1)
    if checkmate?
      puts "\nCheckmate! #{result}\n\n"
    elsif stalemate?
      puts "\nStalemate! #{result}\n\n"
    elsif draw?
      puts "\nDraw! #{result}\n\n"
    elsif check?
      puts "\nCheck! #{result}\n\n"
    else
      puts "\n#{result}\n\n"
    end
  end

  private

  def ensure_alive!
    raise "ChessGame has already been freed" unless @ptr && !@ptr.null?
  end

  def normalize_index(index)
    len = length
    return 0 if len <= 0
    return len - 1 if index.nil? || index < 0 || index >= len

    index
  end
end

def play_cli(fen = ChessLib::DEFAULT_FEN)
  system("clear")
  puts "Welcome to Ruby Chess! (libchess v#{ChessLib.chess_version})"
  puts "Commands: flip, fen, pgn, eco, resign, quit\n\n"

  game = ChessGame.new(fen)
  while (line = Readline.readline("Enter your move: ", true))
    cmd = line.strip
    next if cmd.empty?

    case cmd.downcase
    when "quit", "exit"
      puts "Exiting game."
      break
    when "flip"
      game.flip
    when "fen"
      puts game.fen
    when "pgn"
      puts game.pgn
    when "eco"
      code = game.eco
      puts(code.empty? ? "(no ECO match yet)" : "ECO: #{code}")
    when "resign"
      game.resign(game.active_color)
      puts "Resigned. Result: #{game.result}"
      break
    else
      if game.move(cmd) && game.defined?
        puts "Game over! Result: #{game.result}"
        break
      end
    end
  end
ensure
  game&.free
end

if __FILE__ == $PROGRAM_NAME
  fen_arg = ARGV[0] || ChessLib::DEFAULT_FEN
  play_cli(fen_arg)
end
