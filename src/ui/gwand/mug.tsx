/** On its own, because the start page needs the mug but none of the people. */
export const Mug = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M12 6H17C20 6 20 15 17 15H12" stroke="#d9e4e6" strokeWidth="2.2" fill="none" />
    <path d="M0 3H13L12 19H1Z" fill="#e8a92e" />
    <path d="M3 7V16M6.5 7V16M10 7V16" stroke="#c9861a" strokeWidth="1.2" />
    <path d="M-1 5C-3 1 1-2 3-1 5-4 9-3 9-1 13-2 15 2 13 5Z" fill="#fff8e6" />
  </g>
)
