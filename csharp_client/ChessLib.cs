using System.Reflection;
using System.Runtime.InteropServices;

namespace MultiChess;

internal static class ChessLib
{
    public const string DefaultFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    private const string LibName = "libchess";

    static ChessLib()
    {
        NativeLibrary.SetDllImportResolver(typeof(ChessLib).Assembly, ResolveLibrary);
    }

    private static IntPtr ResolveLibrary(string libraryName, Assembly assembly, DllImportSearchPath? searchPath)
    {
        if (libraryName != LibName)
            return IntPtr.Zero;

        string[] candidates =
        [
            "/usr/local/lib/libchess.so",
            Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "C", "lib", "libchess.so")),
            Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "C", "lib", "libchess.so")),
            Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "C", "lib", "libchess.so"))
        ];

        foreach (var path in candidates)
        {
            if (File.Exists(path) && NativeLibrary.TryLoad(path, out var handle))
                return handle;
        }

        return NativeLibrary.TryLoad("libchess.so", assembly, searchPath, out var fallback)
            ? fallback
            : IntPtr.Zero;
    }

    public static string ConsumeCString(IntPtr ptr)
    {
        if (ptr == IntPtr.Zero) return "";
        try
        {
            return Marshal.PtrToStringUTF8(ptr) ?? "";
        }
        finally
        {
            safe_free(ptr);
        }
    }

    public static string BorrowCString(IntPtr ptr)
    {
        return ptr == IntPtr.Zero ? "" : (Marshal.PtrToStringUTF8(ptr) ?? "");
    }

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr version();

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr init_game([MarshalAs(UnmanagedType.LPUTF8Str)] string? fen);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern void free_game(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern void safe_free(IntPtr ptr);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr from_pgn([MarshalAs(UnmanagedType.LPUTF8Str)] string pgn);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr load_moves([MarshalAs(UnmanagedType.LPUTF8Str)] string moves);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool move(IntPtr game, [MarshalAs(UnmanagedType.LPUTF8Str)] string san);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern int game_length(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr game_position(IntPtr game, uint n);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern int possibleMovesCount(IntPtr pos);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr get_game_header(IntPtr game, [MarshalAs(UnmanagedType.LPUTF8Str)] string label);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool set_game_header(
        IntPtr game,
        [MarshalAs(UnmanagedType.LPUTF8Str)] string label,
        [MarshalAs(UnmanagedType.LPUTF8Str)] string value);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr get_result_string(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr classify_game(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool check(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool checkmate(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool stalemate(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool is_draw(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool can_be_draw(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool is_defined(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool is_threefold_repetition(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool is_fivefold_repetition(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool is_50_moves_rule(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool is_75_moves_rule(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    [return: MarshalAs(UnmanagedType.I1)]
    public static extern bool lowmaterial(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern void resign(IntPtr game, sbyte colour);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern void forfeit_on_time(IntPtr game, sbyte colour);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern sbyte resigned(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern sbyte timedout(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr fen_by_number(IntPtr game, int n);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr san_by_number(IntPtr game, int n);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern sbyte activeColor_by_number(IntPtr game, int n);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr to_pgn(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr game_label(IntPtr game);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr sprintPosition(IntPtr pos);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern IntPtr sprintPositionFlipped(IntPtr pos);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern void printGamePosition(IntPtr game, int n);

    [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
    public static extern void printGamePositionFlipped(IntPtr game, int n);
}
