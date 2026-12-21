export function HeroSceneFallback() {
  const nodes = [
    { id: "OpenAI", x: 110, y: 80, r: 8, color: "#2DD4BF" },
    { id: "Anthropic", x: 350, y: 74, r: 8, color: "#2DD4BF" },
    { id: "Gemini", x: 405, y: 195, r: 7, color: "#10B981" },
    { id: "Mistral", x: 325, y: 300, r: 7, color: "#10B981" },
    { id: "DeepSeek", x: 120, y: 292, r: 7, color: "#34D399" },
    { id: "Together", x: 58, y: 190, r: 6.5, color: "#34D399" },
  ];
  const center = { x: 232, y: 188 };

  return (
    <div
      className="relative flex h-full w-full items-center justify-center rounded-2xl border border-line bg-[#08151f] overflow-hidden"
      aria-label="Diagram of TokenPilot routing workloads across six AI providers"
      role="img"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 48%, rgba(45,212,191,0.14), transparent 62%)",
        }}
      />
      <svg viewBox="0 0 464 376" className="h-full w-full max-w-[464px]">
        <defs>
          <linearGradient id="edgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.18" />
          </linearGradient>
        </defs>

        {/* Orbital reference rings */}
        <circle
          cx={center.x}
          cy={center.y}
          r="116"
          fill="none"
          stroke="rgba(148,179,190,0.12)"
          strokeDasharray="4 6"
        />
        <circle
          cx={center.x}
          cy={center.y}
          r="164"
          fill="none"
          stroke="rgba(148,179,190,0.08)"
        />

        {/* Edges to router */}
        {nodes.map((n) => (
          <line
            key={`edge-${n.id}`}
            x1={center.x}
            y1={center.y}
            x2={n.x}
            y2={n.y}
            stroke="url(#edgeGrad)"
            strokeWidth="1.4"
          />
        ))}

        {/* Cross-provider comparison paths */}
        <line
          x1={nodes[0]!.x}
          y1={nodes[0]!.y}
          x2={nodes[1]!.x}
          y2={nodes[1]!.y}
          stroke="rgba(45,212,191,0.18)"
          strokeWidth="1"
        />
        <line
          x1={nodes[2]!.x}
          y1={nodes[2]!.y}
          x2={nodes[3]!.x}
          y2={nodes[3]!.y}
          stroke="rgba(16,185,129,0.22)"
          strokeWidth="1"
        />
        <line
          x1={nodes[4]!.x}
          y1={nodes[4]!.y}
          x2={nodes[5]!.x}
          y2={nodes[5]!.y}
          stroke="rgba(52,211,153,0.22)"
          strokeWidth="1"
        />

        {/* Center TokenPilot Engine Node */}
        <circle
          cx={center.x}
          cy={center.y}
          r="30"
          fill="#0A221D"
          stroke="#2DD4BF"
          strokeWidth="1.5"
        />
        <text
          x={center.x}
          y={center.y - 2}
          textAnchor="middle"
          fill="#ECF4F5"
          fontSize="10"
          fontFamily="var(--font-jetbrains-mono), monospace"
          fontWeight="600"
        >
          ENGINE
        </text>
        <text
          x={center.x}
          y={center.y + 11}
          textAnchor="middle"
          fill="#2DD4BF"
          fontSize="8.5"
          fontFamily="var(--font-jetbrains-mono), monospace"
        >
          v1.0
        </text>

        {/* Provider Nodes */}
        {nodes.map((n) => (
          <g key={n.id}>
            <circle cx={n.x} cy={n.y} r={n.r + 7} fill={n.color} opacity="0.12" />
            <circle cx={n.x} cy={n.y} r={n.r} fill="#0C1B24" stroke={n.color} strokeWidth="1.6" />
            <text
              x={n.x}
              y={n.y + 24}
              textAnchor="middle"
              fill="#9BB2B9"
              fontSize="10.5"
              fontFamily="var(--font-inter), sans-serif"
              fontWeight="500"
            >
              {n.id}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
