import { useMemo } from "react";
import Tree from "react-d3-tree";
import type { ASTNode, D3Node } from "../lang/AST";
import { toD3Tree } from "../lang/AST";

/**
 * Wraps the AST as a react-d3-tree data structure.
 * Style is minimal—tweak props to taste.
 */
export default function ASTTree({ ast }: { ast: ASTNode }) {
  const data = useMemo<D3Node>(() => toD3Tree(ast), [ast]);

  return (
    <div style={{ width: "100%", height: "70vh", border: "1px solid #ddd" }}>
      <Tree
        data={data as any}
        orientation="vertical"
        translate={{ x: 400, y: 40 }}
        zoomable
        collapsible={false}
        separation={{ siblings: 1, nonSiblings: 1.2 }}
      />
    </div>
  );
}
