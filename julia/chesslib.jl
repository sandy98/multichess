# Chess functions imported from C library
module Chess

using Libdl

const _local_lib = normpath(joinpath(@__DIR__, "..", "C", "lib", "libchess.so"))
const libpath = isfile("/usr/local/lib/libchess.so") ? "/usr/local/lib/libchess.so" : _local_lib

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
    sqsTo::UInt64               # BITBOARD sqsTo
end

struct PositionInfo
    K_bb::UInt64; Q_bb::UInt64; R_bb::UInt64; B_bb::UInt64
    B_l_bb::UInt64; B_d_bb::UInt64; N_bb::UInt64; P_bb::UInt64
    k_bb::UInt64; q_bb::UInt64; r_bb::UInt64; b_bb::UInt64
    b_l_bb::UInt64; b_d_bb::UInt64; n_bb::UInt64; p_bb::UInt64
    Wh_bb::UInt64; Bl_bb::UInt64; All_bb::UInt64

    K_count::Int32; Q_count::Int32; R_count::Int32; B_count::Int32; B_l_count::Int32
    B_d_count::Int32; N_count::Int32; P_count::Int32; k_count::Int32; q_count::Int32
    r_count::Int32; b_count::Int32; b_l_count::Int32; b_d_count::Int32; n_count::Int32
    p_count::Int32; Wh_count::Int32; Bl_count::Int32; All_count::Int32

    origin_coords::Int32
    origin_san::NTuple{12, UInt8}
    possibleMoves::NTuple{16, MovesFrom}
end

# ==============================================================================
# MAIN CHESS LAYOUTS
# ==============================================================================

struct ChessPosition
    piecePlacement::NTuple{64, Int32}
    activeColor::Int32
    castlingAvailability::Int32
    enPassant::Int32
    halfMoveClock::Int32
    fullMoveNumber::Int32
    positionInfo::PositionInfo
end

mutable struct ChessGame
    headers::NTuple{20, GameHeader}
    positions_count::Int32
    claimed_draw::Int32
    resigned::Int32
    forfeit_on_time::Int32
    positions::NTuple{600, ChessPosition}
end

# ==============================================================================
# INTERNAL HELPERS
# ==============================================================================

function _consume_c_string(ptr::Ptr{UInt8})::String
    if ptr == C_NULL
        return ""
    end
    str = unsafe_string(ptr)
    ccall((:safe_free, libpath), Cvoid, (Ptr{Cvoid},), ptr)
    return str
end

function _borrow_c_string(ptr::Cstring)::String
    return ptr == C_NULL ? "" : unsafe_string(ptr)
end

macro call_status(func_sym)
    return esc(:(ccall(($func_sym, libpath), Bool, (Ptr{ChessGame},), ptr)))
end

# ==============================================================================
# HIGH-LEVEL ALIGNED GAME WRAPPER
# ==============================================================================

mutable struct Game
    ptr::Ptr{ChessGame}
    flipped::Bool

    function Game(ptr::Ptr{ChessGame}, flipped::Bool = false)
        if ptr == C_NULL
            error("Failed to initialize Chess.Game (NULL pointer)")
        end
        g = new(ptr, flipped)
        finalizer(free!, g)
        return g
    end
end

function Game(fen::Union{AbstractString, Nothing} = nothing)
    ptr = init_game(fen)
    return Game(ptr, false)
end

function from_pgn(pgn::AbstractString)
    ptr = ccall((:from_pgn, libpath), Ptr{ChessGame}, (Cstring,), String(pgn))
    return ptr == C_NULL ? nothing : Game(ptr, false)
end

function load_moves(moves::AbstractString)
    ptr = ccall((:load_moves, libpath), Ptr{ChessGame}, (Cstring,), String(moves))
    return ptr == C_NULL ? nothing : Game(ptr, false)
end

function free!(g::Game)
    if g.ptr != C_NULL
        ccall((:free_game, libpath), Cvoid, (Ptr{ChessGame},), g.ptr)
        g.ptr = C_NULL
    end
    return nothing
end

@inline function _check_ptr(g::Game)
    g.ptr == C_NULL && error("Chess.Game has already been freed")
    return g.ptr
end

@inline function _normalize_index(g::Game, n::Integer)::Int32
    len = length(g)
    len <= 0 && return Int32(0)
    return (n < 0 || n >= len) ? Int32(len - 1) : Int32(n)
end

Base.length(g::Game) = g.ptr == C_NULL ? 0 : Int(ccall((:game_length, libpath), Cint, (Ptr{ChessGame},), g.ptr))

flip!(g::Game) = (g.flipped = !g.flipped; g)

function move!(g::Game, san_move::AbstractString)::Bool
    ptr = _check_ptr(g)
    return ccall((:move, libpath), Bool, (Ptr{ChessGame}, Cstring), ptr, String(san_move))
end

move(g::Game, san_move::AbstractString)::Bool = move!(g, san_move)

function resign!(g::Game, colour::Char)
    ptr = _check_ptr(g)
    ccall((:resign, libpath), Cvoid, (Ptr{ChessGame}, Cchar), ptr, Cchar(colour))
    return nothing
end

function forfeit_on_time!(g::Game, colour::Char)
    ptr = _check_ptr(g)
    ccall((:forfeit_on_time, libpath), Cvoid, (Ptr{ChessGame}, Cchar), ptr, Cchar(colour))
    return nothing
end

function get_header(g::Game, label::AbstractString)::String
    ptr = _check_ptr(g)
    cstr = ccall((:get_game_header, libpath), Cstring, (Ptr{ChessGame}, Cstring), ptr, String(label))
    return _borrow_c_string(cstr)
end

function set_header!(g::Game, label::AbstractString, value::AbstractString)::Bool
    ptr = _check_ptr(g)
    return ccall((:set_game_header, libpath), Bool, (Ptr{ChessGame}, Cstring, Cstring), ptr, String(label), String(value))
end

function position(g::Game, n::Integer = -1)::Ptr{ChessPosition}
    ptr = _check_ptr(g)
    idx = _normalize_index(g, n)
    return ccall((:game_position, libpath), Ptr{ChessPosition}, (Ptr{ChessGame}, Cuint), ptr, Cuint(idx))
end

function possible_moves_count(g::Game, n::Integer = -1)::Int
    pos = position(g, n)
    return Int(ccall((:possibleMovesCount, libpath), Cint, (Ptr{ChessPosition},), pos))
end

function fen(g::Game, n::Integer = -1)::String
    ptr = _check_ptr(g)
    idx = _normalize_index(g, n)
    cptr = ccall((:fen_by_number, libpath), Ptr{UInt8}, (Ptr{ChessGame}, Cint), ptr, idx)
    return _consume_c_string(cptr)
end

function san(g::Game, n::Integer = -1)::String
    ptr = _check_ptr(g)
    idx = _normalize_index(g, n)
    cstr = ccall((:san_by_number, libpath), Cstring, (Ptr{ChessGame}, Cint), ptr, idx)
    return _borrow_c_string(cstr)
end

function active_color(g::Game, n::Integer = -1)::Char
    ptr = _check_ptr(g)
    idx = _normalize_index(g, n)
    c = ccall((:activeColor_by_number, libpath), Cchar, (Ptr{ChessGame}, Cint), ptr, idx)
    return c == 0 ? '\0' : Char(c)
end

is_check(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:check))
is_checkmate(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:checkmate))
is_stalemate(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:stalemate))
is_draw(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:is_draw))
can_be_draw(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:can_be_draw))
is_defined(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:is_defined))
is_threefold_repetition(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:is_threefold_repetition))
is_fivefold_repetition(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:is_fivefold_repetition))
is_50_moves_rule(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:is_50_moves_rule))
is_75_moves_rule(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:is_75_moves_rule))
is_low_material(g::Game)::Bool = (ptr = _check_ptr(g); @call_status(:lowmaterial))

function resigned(g::Game)::String
    ptr = _check_ptr(g)
    c = ccall((:resigned, libpath), Cchar, (Ptr{ChessGame},), ptr)
    return c == 0 ? "" : string(Char(c))
end

function timed_out(g::Game)::String
    ptr = _check_ptr(g)
    c = ccall((:timedout, libpath), Cchar, (Ptr{ChessGame},), ptr)
    return c == 0 ? "" : string(Char(c))
end

function result(g::Game)::String
    ptr = _check_ptr(g)
    cstr = ccall((:get_result_string, libpath), Cstring, (Ptr{ChessGame},), ptr)
    return _borrow_c_string(cstr)
end

function pgn(g::Game)::String
    ptr = _check_ptr(g)
    cptr = ccall((:to_pgn, libpath), Ptr{UInt8}, (Ptr{ChessGame},), ptr)
    return _consume_c_string(cptr)
end

function label(g::Game)::String
    ptr = _check_ptr(g)
    cptr = ccall((:game_label, libpath), Ptr{UInt8}, (Ptr{ChessGame},), ptr)
    return _consume_c_string(cptr)
end

function eco(g::Game)::String
    ptr = _check_ptr(g)
    cstr = ccall((:classify_game, libpath), Cstring, (Ptr{ChessGame},), ptr)
    return _borrow_c_string(cstr)
end

function sprint_position(g::Game, n::Integer = -1)::String
    pos = position(g, n)
    cptr = g.flipped ?
        ccall((:sprintPositionFlipped, libpath), Ptr{UInt8}, (Ptr{ChessPosition},), pos) :
        ccall((:sprintPosition, libpath), Ptr{UInt8}, (Ptr{ChessPosition},), pos)
    return _consume_c_string(cptr)
end

function print_position(g::Game, n::Integer = -1)
    ptr = _check_ptr(g)
    idx = _normalize_index(g, n)
    printPosition(ptr, idx, g.flipped)
end

# ==============================================================================
# LOW-LEVEL Ptr{ChessGame} FUNCTIONS (Backward Compatibility)
# ==============================================================================

function init_game(fen::Union{AbstractString, Nothing} = nothing)::Ptr{ChessGame}
    c_arg = isnothing(fen) ? C_NULL : String(fen)
    game_ptr = ccall((:init_game, libpath), Ptr{ChessGame}, (Cstring,), c_arg)
    if game_ptr == C_NULL
        error("Failed to initialize chess game with FEN: ", fen)
    end
    return game_ptr
end

function printPosition(game::Ptr{ChessGame}, posNumber::Integer, flipped::Bool = false)
    if flipped
        ccall((:printGamePositionFlipped, libpath), Cvoid, (Ptr{ChessGame}, Int32), game, Int32(posNumber))
    else
        ccall((:printGamePosition, libpath), Cvoid, (Ptr{ChessGame}, Int32), game, Int32(posNumber))
    end
end

function move(game::Ptr{ChessGame}, san_move::AbstractString)::Bool
    game == C_NULL && error("Invalid game pointer (NULL)")
    return ccall((:move, libpath), Bool, (Ptr{ChessGame}, Cstring), game, String(san_move))
end

is_check(game::Ptr{ChessGame})::Bool = (game == C_NULL && error("Invalid game pointer (NULL)"); ptr = game; @call_status(:check))
is_checkmate(game::Ptr{ChessGame})::Bool = (game == C_NULL && error("Invalid game pointer (NULL)"); ptr = game; @call_status(:checkmate))
is_draw(game::Ptr{ChessGame})::Bool = (game == C_NULL && error("Invalid game pointer (NULL)"); ptr = game; @call_status(:is_draw))

export Game, ChessGame, ChessPosition, GameHeader,
       init_game, from_pgn, load_moves, free!,
       move, move!, flip!, resign!, forfeit_on_time!,
       get_header, set_header!, position, possible_moves_count,
       fen, san, active_color, result, pgn, label, eco,
       sprint_position, print_position, printPosition,
       is_check, is_checkmate, is_stalemate, is_draw, can_be_draw, is_defined,
       is_threefold_repetition, is_fivefold_repetition,
       is_50_moves_rule, is_75_moves_rule, is_low_material,
       resigned, timed_out, printversion

end
