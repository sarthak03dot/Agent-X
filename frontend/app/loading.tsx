export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh]">
      <div className="relative h-24 w-24">
        <div className="absolute inset-0 rounded-full border-4 border-blue-500/20" />
        <div className="absolute inset-0 rounded-full border-4 border-t-blue-500 animate-spin" />
      </div>
      <h2 className="mt-8 text-xl font-medium text-gray-400 animate-pulse">
        Initializing AgentX...
      </h2>
    </div>
  );
}
