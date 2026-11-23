using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

// A job owns the compiler or executable and every child it creates. Windows
// closes the job handle even if Node has to terminate this launcher.
public static class WindowsRunner {
    [StructLayout(LayoutKind.Sequential)]
    private struct BasicLimits {
        public long UserTime, JobTime;
        public uint Flags;
        public UIntPtr WorkingMin, WorkingMax;
        public uint ProcessLimit;
        public UIntPtr Affinity;
        public uint Priority, Scheduling;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct IoCounters {
        public ulong Reads, Writes, Other, ReadBytes, WriteBytes, OtherBytes;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct JobLimits {
        public BasicLimits Basic;
        public IoCounters Io;
        public UIntPtr ProcessMemory, JobMemory, PeakProcess, PeakJob;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct Startup {
        public int Size;
        public string Reserved, Desktop, Title;
        public int X, Y, Width, Height, Columns, Rows, Fill, Flags;
        public short Show, ReservedCount;
        public IntPtr ReservedData, Input, Output, Error;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ProcessInfo {
        public IntPtr Process, Thread;
        public int ProcessId, ThreadId;
    }

    [DllImport("kernel32", SetLastError = true)] private static extern IntPtr CreateJobObject(IntPtr security, IntPtr name);
    [DllImport("kernel32", SetLastError = true)] private static extern bool SetInformationJobObject(IntPtr job, int kind, ref JobLimits limits, int size);
    [DllImport("kernel32", SetLastError = true)] private static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)] private static extern bool CreateProcess(
        string app, StringBuilder command, IntPtr processSecurity, IntPtr threadSecurity, bool inherit,
        uint flags, IntPtr env, string cwd, ref Startup startup, out ProcessInfo process);
    [DllImport("kernel32", SetLastError = true)] private static extern IntPtr GetStdHandle(int handle);
    [DllImport("kernel32", SetLastError = true)] private static extern uint ResumeThread(IntPtr thread);
    [DllImport("kernel32", SetLastError = true)] private static extern uint WaitForSingleObject(IntPtr handle, uint timeout);
    [DllImport("kernel32", SetLastError = true)] private static extern bool GetExitCodeProcess(IntPtr process, out uint exit);
    [DllImport("kernel32")] private static extern bool TerminateProcess(IntPtr process, uint exit);
    [DllImport("kernel32")] private static extern bool CloseHandle(IntPtr handle);

    private static string Quote(string value) {
        var quoted = new StringBuilder("\"");
        int slashes = 0;
        foreach (char c in value) {
            if (c == '\\') { slashes++; continue; }
            quoted.Append('\\', c == '"' ? slashes * 2 + 1 : slashes);
            quoted.Append(c);
            slashes = 0;
        }
        return quoted.Append('\\', slashes * 2).Append('"').ToString();
    }

    private static void Check(bool ok) {
        if (!ok) throw new Win32Exception(Marshal.GetLastWin32Error());
    }

    public static int Main(string[] args) {
        if (args.Length == 0) return 125;
        IntPtr job = IntPtr.Zero;
        ProcessInfo child = new ProcessInfo();
        try {
            job = CreateJobObject(IntPtr.Zero, IntPtr.Zero);
            Check(job != IntPtr.Zero);
            var limits = new JobLimits();
            limits.Basic.Flags = 0x2000; // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
            Check(SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(typeof(JobLimits))));
            var startup = new Startup {
                Size = Marshal.SizeOf(typeof(Startup)), Flags = 0x100, // STARTF_USESTDHANDLES
                Input = GetStdHandle(-10), Output = GetStdHandle(-11), Error = GetStdHandle(-12),
            };
            var command = new StringBuilder(string.Join(" ", Array.ConvertAll(args, Quote)));
            const uint suspendedNoWindow = 0x08000004;
            Check(CreateProcess(args[0], command, IntPtr.Zero, IntPtr.Zero, true, suspendedNoWindow,
                IntPtr.Zero, null, ref startup, out child));
            if (!AssignProcessToJobObject(job, child.Process)) {
                var problem = new Win32Exception(Marshal.GetLastWin32Error());
                TerminateProcess(child.Process, 125);
                throw problem;
            }
            Check(ResumeThread(child.Thread) != uint.MaxValue);
            Check(WaitForSingleObject(child.Process, uint.MaxValue) == 0);
            uint exit;
            Check(GetExitCodeProcess(child.Process, out exit));
            return unchecked((int)exit);
        } catch (Exception error) {
            Console.Error.WriteLine("Native launcher: " + error.Message);
            return 125;
        } finally {
            if (child.Thread != IntPtr.Zero) CloseHandle(child.Thread);
            if (child.Process != IntPtr.Zero) CloseHandle(child.Process);
            if (job != IntPtr.Zero) CloseHandle(job);
        }
    }
}
