export function LoadingScreen({ message = 'Loading SmartStay...' }: { message?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-amber-600" />
      <p className="mt-4 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
