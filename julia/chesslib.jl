#Chess functions imported from C library
#
module Chess

using Libdl

libpath = "/usr/local/lib/libchess.so"

chessversion = unsafe_string(ccall((:version, libpath), Cstring, ()))
printversion() = println("Chess version: $(chessversion)")

# ==============================================================================
# ALIASES & DATA SUB-STRUCTURES
# ==============================================================================


struct GameHeader
    label::NTuple{25, UInt8}    # char label[25]
    value::NTuple{128, UInt8}   # char value[128]
end

struct MovesFrom
    sqFrom::Int32               # int sqFrom
    sqsTo::UInt64             # UInt64 sqsTo
end

struct PositionInfo
    # Bitboards (UInt64) - Grouped vertically for perfect parsing
    K_bb::UInt64
    Q_bb::UInt64
    R_bb::UInt64
    B_bb::UInt64
    B_l_bb::UInt64
    B_d_bb::UInt64
    N_bb::UInt64
    P_bb::UInt64
    k_bb::UInt64
    q_bb::UInt64
    r_bb::UInt64
    b_bb::UInt64
    b_l_bb::UInt64
    b_d_bb::UInt64
    n_bb::UInt64
    p_bb::UInt64
    Wh_bb::UInt64
    Bl_bb::UInt64
    All_bb::UInt64
    
    # Piece Counts (Int32)
    K_count::Int32; Q_count::Int32; R_count::Int32; B_count::Int32; B_l_count::Int32
    B_d_count::Int32; N_count::Int32; P_count::Int32; k_count::Int32; q_count::Int32
    r_count::Int32; b_count::Int32; b_l_count::Int32; b_d_count::Int32; n_count::Int32
    p_count::Int32; Wh_count::Int32; Bl_count::Int32; All_count::Int32
    
    # Extra Meta
    origin_coords::Int32
    origin_san::NTuple{12, UInt8}
    possibleMoves::NTuple{16, MovesFrom}
end


# ==============================================================================
# MAIN CHESS LAYOUTS
# ==============================================================================

struct ChessPosition
    piecePlacement::NTuple{64, Int32} # int piecePlacement[64]
    activeColor::Int32                # int activeColor
    castlingAvailability::Int32       # int castlingAvailability
    enPassant::Int32                  # int enPassant
    halfMoveClock::Int32              # int halfMoveClock
    fullMoveNumber::Int32             # int fullMoveNumber
    positionInfo::PositionInfo        # PositionInfo positionInfo
end

mutable struct ChessGame
    headers::NTuple{20, GameHeader}        # GameHeader headers[20]
    positions_count::Int32                 # int positions_count
    claimed_draw::Int32                    # int claimed_draw
    resigned::Int32                        # int resigned
    forfeit_on_time::Int32                 # int forfeit_on_time
    positions::NTuple{600, ChessPosition}  # ChessPosition positions[600]
end


# 1. Define the wrapper function with an optional argument
function init_game(fen::Union{String, Nothing} = nothing)
    # Convert Julia 'nothing' to C_NULL, otherwise use the FEN string directly
    c_arg = isnothing(fen) ? C_NULL : fen

    # Call the C function
    # Return type: Ptr{Chess.ChessGame} (ChessGame*)
    # Argument type: Cstring (const char*)
    game_ptr = ccall((:init_game, libpath), Ptr{ChessGame}, (Cstring,), c_arg)

    if game_ptr == C_NULL
        error("Failed to initialize chess game with FEN: ", fen)
    end

    return game_ptr
end

# 2. Example Usage

# Option A: Start a default game (passes C_NULL automatically)
default_game = init_game()

# Option B: Start from a specific FEN position (e.g., standard French Defense)
french_defense_fen = "rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2"
french_game = init_game(french_defense_fen)

function printPosition(game::Ptr{ChessGame}, posNumber::Integer, flipped::Bool = false)
    func_name = flipped ? "printGamePositionFlipped" : "printGamePosition"
    lib_handle = dlopen(libpath)
    func_ptr = dlsym(lib_handle, func_name)
    ccall(func_ptr, Cvoid, (Ptr{ChessGame}, Int32), game, posNumber)
end

# Define a helper macro to generate the ccall signature dynamically
macro call_print(func_sym)
    # Escaping keeps your variables mapping correctly to the function scope
    return esc(:(ccall(($func_sym, libpath), Cvoid, (Ptr{Chess.ChessGame}, Int32), game, posNumber)))
end

function mprintPosition(game::Ptr{ChessGame}, posNumber::Integer, flipped::Bool = false)
    # Use the macro to inject the hardcoded symbols at compile-time cleanly
    flipped ? @call_print(:printGamePositionFlipped) : @call_print(:printGamePosition)
end

# ==============================================================================
# METAPROGRAMMING UTILITIES (DRY Infrastructure)
# ==============================================================================

# Macro to generate status-checking ccalls that only require the game pointer
macro call_status(func_sym)
    return esc(:(ccall(($func_sym, libpath), Bool, (Ptr{ChessGame},), game)))
end

# ==============================================================================
# CORE GAMEPLAY FUNCTIONS
# ==============================================================================

"""
    move(game::Ptr{ChessGame}, san_move::String) -> Bool

Executes a move using Standard Algebraic Notation (e.g., "e4", "Nf3").
Returns `true` if the move was valid and executed, `false` otherwise.
"""
function move(game::Ptr{ChessGame}, san_move::String)
    if game == C_NULL
        error("Invalid game pointer (NULL)")
    end
    # C signature: bool move(ChessGame* game, const char* san)
    return ccall((:move, libpath), Bool, (Ptr{ChessGame}, Cstring), game, san_move)
end

"""
    is_check(game::Ptr{Cvoid}) -> Bool

Returns `true` if the current player is in check.
"""
function is_check(game::Ptr{ChessGame})        
    if game == C_NULL; error("Invalid game pointer (NULL)") end
    # C signature: bool check(ChessGame* game)
    return @call_status(:check)
end

"""
    is_checkmate(game::Ptr{Cvoid}) -> Bool

Returns `true` if the game has ended in checkmate.
"""
function is_checkmate(game::Ptr{ChessGame})
    if game == C_NULL; error("Invalid game pointer (NULL)") end
    # C signature: bool checkmate(ChessGame* game)
    return @call_status(:checkmate)
end

"""
    is_draw(game::Ptr{Cvoid}) -> Bool

Returns `true` if the game has ended in a draw.
"""
function is_draw(game::Ptr{ChessGame})
    if game == C_NULL; error("Invalid game pointer (NULL)") end
    # C signature: bool checkmate(ChessGame* game)
    return @call_status(:is_draw)
end








end


