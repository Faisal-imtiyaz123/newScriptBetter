import { useMemo, useRef, useState } from "react";
import Tree from "react-d3-tree";
import { runSource } from "./lang";
import { astToTree } from "./astToTree";

// const SAMPLE = `
// // language demo

// print("=== vars / const ===");
// let a = 3;
// const c = 10;
// var x = 1;
// a += 2;
// print(a, c, x); // second arg ignored by builtin, just demo

// print("=== arrays / objects ===");
// let arr = [1,2,3];
// let o = {foo: 42, bar: a};
// print(arr[1], o.foo);
// arr[1] = 7;
// print(arr);

// print("=== functions / closures ===");
// function add(n) { return function(m) { return n + m; } }
// let add5 = add(5);
// print(add5(7)); // 12

// print("=== while / for / break / continue ===");
// let i = 0;
// while (i < 3) { 
//   print("w", i); 
//   i = i + 1;
// }

// for (let j = 0; j < 5; j = j + 1) {
//   if (j == 2) continue;
//   if (j == 4) break;
//   print("f", j);
// }

// print("=== logical / ternary ===");
// print( (0 || 99) && 1 ? "yes" : "no" );

// print("=== range builtin ===");
// let sum = 0;
// for (let k = 0; k < len(range(10)); k = k + 1) {
//   sum += k;
// }
// print(sum); // 45
// `;
const SAMPLE = ``;
export default function App() {
  const [code, setCode] = useState(SAMPLE);
  const [output, setOutput] = useState<string[]>([]);
  const [treeData, setTreeData] = useState<any>(null);
  const ref = useRef<HTMLDivElement>(null);

  const handleRun = () => {
    setOutput([]);
    try {
      const { ast, outputs } = runSource(code, (s) => setOutput((prev) => [...prev, s]));
      setTreeData(astToTree(ast));
    } catch (e: any) {
      setOutput([`Error: ${e.message ?? String(e)}`]);
      setTreeData(null);
    }
  };

  const dimensions = useMemo(() => {
    const w = ref.current?.clientWidth ?? 800;
    const h = 500;
    return { w, h };
  }, [ref.current]);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, height: "100vh", padding: 16 }}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <h2>newScript+ — editor</h2>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          style={{ flex: 1, fontFamily: "monospace", fontSize: 14, padding: 12 }}
        />
        <button onClick={handleRun} style={{ marginTop: 8, padding: "8px 12px" }}>
          Run & Visualize AST
        </button>
        <h3>Output</h3>
        <pre style={{ background: "#111", color: "#0f0", padding: 12, minHeight: 160, whiteSpace: "pre-wrap" }}>
{output.join("\n")}
        </pre>
      </div>

      <div ref={ref} style={{ borderLeft: "1px solid #ddd", paddingLeft: 16 }}>
        <h2>AST</h2>
        {treeData ? (
          <div style={{ width: "100%", height: 600 }}>
            <Tree
              data={treeData}
              orientation="vertical"
              translate={{ x: (dimensions.w ?? 800) / 2, y: 60 }}
              separation={{ siblings: 1.1, nonSiblings: 1.2 }}
              zoom={0.8}
              collapsible={false}
              pathFunc="elbow"
            />
          </div>
        ) : (
          <p>Run code to view AST.</p>
        )}
      </div>
    </div>
  );
}
