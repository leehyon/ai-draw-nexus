/**
 * The drawings the start cases come with.
 *
 * A case shows a picture of what it draws, so the drawing has to be there:
 * it is opened as it is. No model is asked and no request is made — the
 * reader sees the result at once, and may change it afterwards.
 *
 * The drawings are the ones next-ai-draw-io saved for its own start cases
 * (Apache-2.0), which are the pictures the tiles show as well; see
 * THIRD_PARTY_NOTICES.md.
 */

/** The transformer, with the attention weights as flowing lines. */
export const ANIMATED_DIAGRAM = `<mxCell id="title" parent="1" style="text;align=center;verticalAlign=middle;fontSize=20;fontStyle=1;fontColor=#1A1A1A;whiteSpace=wrap;html=1;" value="Transformer Architecture" vertex="1">
  <mxGeometry height="30" width="600" x="95" y="8" as="geometry" />
</mxCell>
<mxCell id="subtitle" parent="1" style="text;align=center;verticalAlign=middle;fontSize=12;fontColor=#666666;whiteSpace=wrap;html=1;" value="Encoder-decoder model from &quot;Attention Is All You Need&quot; (Vaswani et al., 2017)" vertex="1">
  <mxGeometry height="20" width="600" x="95" y="36" as="geometry" />
</mxCell>
<mxCell id="legend" parent="1" style="rounded=1;absoluteArcSize=1;arcSize=12;fillColor=#ffffff;strokeColor=#CCCCCC;verticalAlign=top;align=left;spacingLeft=10;spacingTop=4;fontStyle=1;fontColor=#4D4D4D;whiteSpace=wrap;html=1;" value="Legend" vertex="1">
  <mxGeometry height="150" width="260" x="54" y="96" as="geometry" />
</mxCell>
<mxCell id="lg_e1" edge="1" parent="1" style="strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;">
  <mxGeometry relative="1" as="geometry">
    <mxPoint x="72" y="134" as="sourcePoint" />
    <mxPoint x="122" y="134" as="targetPoint" />
  </mxGeometry>
</mxCell>
<mxCell id="lg_t1" parent="1" style="text;align=left;verticalAlign=middle;fontSize=11;fontColor=#333333;whiteSpace=wrap;html=1;" value="Main data flow" vertex="1">
  <mxGeometry height="20" width="170" x="134" y="124" as="geometry" />
</mxCell>
<mxCell id="lg_e2" edge="1" parent="1" style="strokeColor=#999999;strokeWidth=1.5;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;">
  <mxGeometry relative="1" as="geometry">
    <mxPoint x="72" y="162" as="sourcePoint" />
    <mxPoint x="122" y="162" as="targetPoint" />
  </mxGeometry>
</mxCell>
<mxCell id="lg_t2" parent="1" style="text;align=left;verticalAlign=middle;fontSize=11;fontColor=#333333;whiteSpace=wrap;html=1;" value="Residual (skip) connection" vertex="1">
  <mxGeometry height="20" width="170" x="134" y="152" as="geometry" />
</mxCell>
<mxCell id="lg_e3" edge="1" parent="1" style="strokeColor=#d79b00;strokeWidth=2.5;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;">
  <mxGeometry relative="1" as="geometry">
    <mxPoint x="72" y="190" as="sourcePoint" />
    <mxPoint x="122" y="190" as="targetPoint" />
  </mxGeometry>
</mxCell>
<mxCell id="lg_t3" parent="1" style="text;align=left;verticalAlign=middle;fontSize=11;fontColor=#333333;whiteSpace=wrap;html=1;" value="Encoder output (K, V) to decoder" vertex="1">
  <mxGeometry height="20" width="170" x="134" y="180" as="geometry" />
</mxCell>
<mxCell id="lg_t4" parent="1" style="text;align=left;verticalAlign=middle;fontSize=11;fontColor=#333333;whiteSpace=wrap;html=1;" value="&lt;b&gt;N×&lt;/b&gt;: each layer is stacked N = 6 times" vertex="1">
  <mxGeometry height="24" width="236" x="70" y="210" as="geometry" />
</mxCell>
<mxCell id="enc_frame" parent="1" style="rounded=1;absoluteArcSize=1;arcSize=18;fillColor=#FAFAFA;strokeColor=#B3B3B3;verticalAlign=top;align=left;spacingLeft=10;spacingTop=2;fontStyle=1;fontColor=#4D4D4D;whiteSpace=wrap;html=1;" value="Encoder" vertex="1">
  <mxGeometry height="294" width="260" x="54" y="340" as="geometry" />
</mxCell>
<mxCell id="dec_frame" parent="1" style="rounded=1;absoluteArcSize=1;arcSize=18;fillColor=#FAFAFA;strokeColor=#B3B3B3;verticalAlign=top;align=left;spacingLeft=10;spacingTop=2;fontStyle=1;fontColor=#4D4D4D;whiteSpace=wrap;html=1;" value="Decoder" vertex="1">
  <mxGeometry height="422" width="260" x="476" y="212" as="geometry" />
</mxCell>
<mxCell id="enc_n" parent="1" style="text;align=center;verticalAlign=middle;fontSize=16;fontStyle=1;fontColor=#4D4D4D;whiteSpace=wrap;html=1;" value="N×" vertex="1">
  <mxGeometry height="30" width="44" x="6" y="472" as="geometry" />
</mxCell>
<mxCell id="dec_n" parent="1" style="text;align=center;verticalAlign=middle;fontSize=16;fontStyle=1;fontColor=#4D4D4D;whiteSpace=wrap;html=1;" value="N×" vertex="1">
  <mxGeometry height="30" width="44" x="740" y="408" as="geometry" />
</mxCell>
<mxCell id="enc_in" parent="1" style="rounded=1;fillColor=#f5f5f5;strokeColor=#666666;fontColor=#333333;whiteSpace=wrap;html=1;" value="Inputs" vertex="1">
  <mxGeometry height="32" width="190" x="94" y="744" as="geometry" />
</mxCell>
<mxCell id="enc_emb" parent="1" style="rounded=1;fillColor=#f8cecc;strokeColor=#b85450;whiteSpace=wrap;html=1;" value="Input Embedding" vertex="1">
  <mxGeometry height="34" width="190" x="94" y="694" as="geometry" />
</mxCell>
<mxCell id="enc_add" parent="1" style="shape=orEllipse;perimeter=ellipsePerimeter;fillColor=#ffffff;strokeColor=#4D4D4D;strokeWidth=1.5;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="26" width="26" x="176" y="652" as="geometry" />
</mxCell>
<mxCell id="enc_d1" parent="1" style="ellipse;fillColor=#4D4D4D;strokeColor=none;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="8" width="8" x="185" y="608" as="geometry" />
</mxCell>
<mxCell id="enc_mha" parent="1" style="rounded=1;fillColor=#ffe6cc;strokeColor=#d79b00;whiteSpace=wrap;html=1;" value="Multi-Head Attention" vertex="1">
  <mxGeometry height="40" width="190" x="94" y="550" as="geometry" />
</mxCell>
<mxCell id="enc_an1" parent="1" style="rounded=1;fillColor=#fff2cc;strokeColor=#d6b656;whiteSpace=wrap;html=1;" value="Add &amp;amp; Norm" vertex="1">
  <mxGeometry height="28" width="190" x="94" y="502" as="geometry" />
</mxCell>
<mxCell id="enc_d2" parent="1" style="ellipse;fillColor=#4D4D4D;strokeColor=none;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="8" width="8" x="185" y="476" as="geometry" />
</mxCell>
<mxCell id="enc_ff" parent="1" style="rounded=1;fillColor=#dae8fc;strokeColor=#6c8ebf;whiteSpace=wrap;html=1;" value="Feed Forward" vertex="1">
  <mxGeometry height="40" width="190" x="94" y="418" as="geometry" />
</mxCell>
<mxCell id="enc_an2" parent="1" style="rounded=1;fillColor=#fff2cc;strokeColor=#d6b656;whiteSpace=wrap;html=1;" value="Add &amp;amp; Norm" vertex="1">
  <mxGeometry height="28" width="190" x="94" y="370" as="geometry" />
</mxCell>
<mxCell id="pe" parent="1" style="rounded=1;fillColor=#e1d5e7;strokeColor=#9673a6;whiteSpace=wrap;html=1;" value="Positional Encoding" vertex="1">
  <mxGeometry height="36" width="140" x="325" y="647" as="geometry" />
</mxCell>
<mxCell id="dec_out" parent="1" style="rounded=1;fillColor=#f5f5f5;strokeColor=#666666;fontColor=#333333;whiteSpace=wrap;html=1;" value="Outputs (shifted right)" vertex="1">
  <mxGeometry height="32" width="190" x="506" y="744" as="geometry" />
</mxCell>
<mxCell id="dec_emb" parent="1" style="rounded=1;fillColor=#f8cecc;strokeColor=#b85450;whiteSpace=wrap;html=1;" value="Output Embedding" vertex="1">
  <mxGeometry height="34" width="190" x="506" y="694" as="geometry" />
</mxCell>
<mxCell id="dec_add" parent="1" style="shape=orEllipse;perimeter=ellipsePerimeter;fillColor=#ffffff;strokeColor=#4D4D4D;strokeWidth=1.5;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="26" width="26" x="588" y="652" as="geometry" />
</mxCell>
<mxCell id="dec_d1" parent="1" style="ellipse;fillColor=#4D4D4D;strokeColor=none;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="8" width="8" x="597" y="608" as="geometry" />
</mxCell>
<mxCell id="dec_mmha" parent="1" style="rounded=1;fillColor=#ffe6cc;strokeColor=#d79b00;whiteSpace=wrap;html=1;" value="Masked Multi-Head Attention" vertex="1">
  <mxGeometry height="40" width="190" x="506" y="550" as="geometry" />
</mxCell>
<mxCell id="dec_an1" parent="1" style="rounded=1;fillColor=#fff2cc;strokeColor=#d6b656;whiteSpace=wrap;html=1;" value="Add &amp;amp; Norm" vertex="1">
  <mxGeometry height="28" width="190" x="506" y="502" as="geometry" />
</mxCell>
<mxCell id="dec_d2" parent="1" style="ellipse;fillColor=#4D4D4D;strokeColor=none;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="8" width="8" x="597" y="476" as="geometry" />
</mxCell>
<mxCell id="dec_xmha" parent="1" style="rounded=1;fillColor=#ffe6cc;strokeColor=#d79b00;whiteSpace=wrap;html=1;" value="Multi-Head Cross-Attention" vertex="1">
  <mxGeometry height="40" width="190" x="506" y="418" as="geometry" />
</mxCell>
<mxCell id="dec_an2" parent="1" style="rounded=1;fillColor=#fff2cc;strokeColor=#d6b656;whiteSpace=wrap;html=1;" value="Add &amp;amp; Norm" vertex="1">
  <mxGeometry height="28" width="190" x="506" y="370" as="geometry" />
</mxCell>
<mxCell id="dec_d3" parent="1" style="ellipse;fillColor=#4D4D4D;strokeColor=none;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="8" width="8" x="597" y="344" as="geometry" />
</mxCell>
<mxCell id="dec_ff" parent="1" style="rounded=1;fillColor=#dae8fc;strokeColor=#6c8ebf;whiteSpace=wrap;html=1;" value="Feed Forward" vertex="1">
  <mxGeometry height="40" width="190" x="506" y="286" as="geometry" />
</mxCell>
<mxCell id="dec_an3" parent="1" style="rounded=1;fillColor=#fff2cc;strokeColor=#d6b656;whiteSpace=wrap;html=1;" value="Add &amp;amp; Norm" vertex="1">
  <mxGeometry height="28" width="190" x="506" y="238" as="geometry" />
</mxCell>
<mxCell id="dec_lin" parent="1" style="rounded=1;fillColor=#d5e8d4;strokeColor=#82b366;whiteSpace=wrap;html=1;" value="Linear" vertex="1">
  <mxGeometry height="30" width="190" x="506" y="162" as="geometry" />
</mxCell>
<mxCell id="dec_soft" parent="1" style="rounded=1;fillColor=#d5e8d4;strokeColor=#82b366;whiteSpace=wrap;html=1;" value="Softmax" vertex="1">
  <mxGeometry height="30" width="190" x="506" y="114" as="geometry" />
</mxCell>
<mxCell id="dec_prob" parent="1" style="rounded=1;fillColor=#f5f5f5;strokeColor=#666666;fontColor=#333333;whiteSpace=wrap;html=1;" value="Output Probabilities" vertex="1">
  <mxGeometry height="30" width="190" x="506" y="66" as="geometry" />
</mxCell>
<mxCell id="q_lab" parent="1" style="text;align=right;verticalAlign=middle;fontSize=11;fontStyle=1;fontColor=#9C6500;whiteSpace=wrap;html=1;" value="Q" vertex="1">
  <mxGeometry height="18" width="24" x="571" y="458" as="geometry" />
</mxCell>
<mxCell id="e1" edge="1" parent="1" source="enc_in" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="enc_emb">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e2" edge="1" parent="1" source="enc_emb" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="enc_add">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e3" edge="1" parent="1" source="enc_add" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=none;html=1;" target="enc_d1">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e4" edge="1" parent="1" source="enc_d1" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="enc_mha">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e5" edge="1" parent="1" source="enc_mha" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="enc_an1">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e6" edge="1" parent="1" source="enc_an1" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=none;html=1;" target="enc_d2">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e7" edge="1" parent="1" source="enc_d2" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="enc_ff">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e8" edge="1" parent="1" source="enc_ff" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="enc_an2">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e9" edge="1" parent="1" source="enc_an2" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0;entryY=0.5;strokeColor=#d79b00;strokeWidth=2.5;flowAnimation=1;endArrow=block;endFill=1;endSize=5;fontSize=11;fontColor=#9C6500;labelBackgroundColor=#ffffff;html=1;" target="dec_xmha" value="Encoder output&lt;br&gt;(Keys, Values)">
  <mxGeometry relative="1" x="-0.15" as="geometry">
    <Array as="points">
      <mxPoint x="189" y="316" />
      <mxPoint x="395" y="316" />
      <mxPoint x="395" y="438" />
    </Array>
  </mxGeometry>
</mxCell>
<mxCell id="r1" edge="1" parent="1" source="enc_d1" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#999999;strokeWidth=1.5;flowAnimation=1;endArrow=block;endFill=1;endSize=5;exitX=0;exitY=0.5;entryX=0;entryY=0.5;html=1;" target="enc_an1">
  <mxGeometry relative="1" as="geometry">
    <Array as="points">
      <mxPoint x="74" y="612" />
      <mxPoint x="74" y="516" />
    </Array>
  </mxGeometry>
</mxCell>
<mxCell id="r2" edge="1" parent="1" source="enc_d2" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#999999;strokeWidth=1.5;flowAnimation=1;endArrow=block;endFill=1;endSize=5;exitX=0;exitY=0.5;entryX=0;entryY=0.5;html=1;" target="enc_an2">
  <mxGeometry relative="1" as="geometry">
    <Array as="points">
      <mxPoint x="74" y="480" />
      <mxPoint x="74" y="384" />
    </Array>
  </mxGeometry>
</mxCell>
<mxCell id="p1" edge="1" parent="1" source="pe" style="edgeStyle=orthogonalEdgeStyle;exitY=0.5;entryY=0.5;strokeColor=#9673a6;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;exitX=0;entryX=1;html=1;" target="enc_add">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="p2" edge="1" parent="1" source="pe" style="edgeStyle=orthogonalEdgeStyle;exitY=0.5;entryY=0.5;strokeColor=#9673a6;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;exitX=1;entryX=0;html=1;" target="dec_add">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d1" edge="1" parent="1" source="dec_out" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_emb">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d2" edge="1" parent="1" source="dec_emb" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_add">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d3" edge="1" parent="1" source="dec_add" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=none;html=1;" target="dec_d1">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d4" edge="1" parent="1" source="dec_d1" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_mmha">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d5" edge="1" parent="1" source="dec_mmha" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_an1">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d6" edge="1" parent="1" source="dec_an1" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=none;html=1;" target="dec_d2">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d7" edge="1" parent="1" source="dec_d2" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_xmha">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d8" edge="1" parent="1" source="dec_xmha" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_an2">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d9" edge="1" parent="1" source="dec_an2" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=none;html=1;" target="dec_d3">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d10" edge="1" parent="1" source="dec_d3" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_ff">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d11" edge="1" parent="1" source="dec_ff" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_an3">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d12" edge="1" parent="1" source="dec_an3" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_lin">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d13" edge="1" parent="1" source="dec_lin" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_soft">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="d14" edge="1" parent="1" source="dec_soft" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;strokeColor=#4D4D4D;strokeWidth=2;flowAnimation=1;endArrow=block;endFill=1;endSize=5;html=1;" target="dec_prob">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="r3" edge="1" parent="1" source="dec_d1" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#999999;strokeWidth=1.5;flowAnimation=1;endArrow=block;endFill=1;endSize=5;exitX=1;exitY=0.5;entryX=1;entryY=0.5;html=1;" target="dec_an1">
  <mxGeometry relative="1" as="geometry">
    <Array as="points">
      <mxPoint x="716" y="612" />
      <mxPoint x="716" y="516" />
    </Array>
  </mxGeometry>
</mxCell>
<mxCell id="r4" edge="1" parent="1" source="dec_d2" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#999999;strokeWidth=1.5;flowAnimation=1;endArrow=block;endFill=1;endSize=5;exitX=1;exitY=0.5;entryX=1;entryY=0.5;html=1;" target="dec_an2">
  <mxGeometry relative="1" as="geometry">
    <Array as="points">
      <mxPoint x="716" y="480" />
      <mxPoint x="716" y="384" />
    </Array>
  </mxGeometry>
</mxCell>
<mxCell id="r5" edge="1" parent="1" source="dec_d3" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#999999;strokeWidth=1.5;flowAnimation=1;endArrow=block;endFill=1;endSize=5;exitX=1;exitY=0.5;entryX=1;entryY=0.5;html=1;" target="dec_an3">
  <mxGeometry relative="1" as="geometry">
    <Array as="points">
      <mxPoint x="716" y="348" />
      <mxPoint x="716" y="252" />
    </Array>
  </mxGeometry>
</mxCell>`

/** The troubleshooting flowchart the picture shows. */
export const FLOWCHART_DIAGRAM = `flowchart TD
  A["Lamp doesn't work"] --> B{"Lamp<br/>plugged in?"}
  B -->|No| C["Plug in lamp"]
  B -->|Yes| D{"Bulb<br/>burned out?"}
  D -->|Yes| E["Replace bulb"]
  D -->|No| F["Repair lamp"]`

/** The method of the chain-of-thought paper. */
export const PAPER_DIAGRAM = `<mxCell id="title" parent="1" style="text;align=center;verticalAlign=middle;fontSize=20;fontStyle=1;whiteSpace=wrap;html=1;" value="Chain-of-Thought Prompting Elicits Reasoning in Large Language Models&lt;br&gt;&lt;span style=&quot;font-size:12px;font-weight:normal;color:#555555&quot;&gt;Jason Wei et al.&lt;/span&gt;" vertex="1">
  <mxGeometry height="44" width="760" x="20" y="8" as="geometry" />
</mxCell>
<mxCell id="sec1" parent="1" style="swimlane;startSize=30;rounded=1;arcSize=3;fontSize=14;fontStyle=1;fillColor=#f8cecc;strokeColor=#b85450;swimlaneFillColor=#fdf2f1;whiteSpace=wrap;html=1;" value="1. Problem" vertex="1">
  <mxGeometry height="260" width="270" x="20" y="58" as="geometry" />
</mxCell>
<mxCell id="p1" parent="sec1" style="rounded=1;arcSize=6;fontSize=11;align=left;verticalAlign=top;spacing=6;fillColor=#ffffff;strokeColor=#b85450;whiteSpace=wrap;html=1;" value="&lt;b&gt;Scaling alone is not enough&lt;/b&gt;&lt;br&gt;Bigger LLMs still struggle with arithmetic, commonsense and symbolic reasoning" vertex="1">
  <mxGeometry height="58" width="246" x="12" y="40" as="geometry" />
</mxCell>
<mxCell id="p0" parent="sec1" style="text;fontSize=11;fontStyle=1;fontColor=#666666;verticalAlign=middle;whiteSpace=wrap;html=1;" value="Prior approaches" vertex="1">
  <mxGeometry height="18" width="246" x="12" y="106" as="geometry" />
</mxCell>
<mxCell id="p2" parent="sec1" style="rounded=1;arcSize=6;fontSize=11;align=left;verticalAlign=top;spacing=6;fillColor=#ffffff;strokeColor=#b85450;whiteSpace=wrap;html=1;" value="&lt;b&gt;Finetuning&lt;/b&gt;&lt;br&gt;Needs large datasets of written explanations; costly and task-specific" vertex="1">
  <mxGeometry height="56" width="246" x="12" y="128" as="geometry" />
</mxCell>
<mxCell id="p3" parent="sec1" style="rounded=1;arcSize=6;fontSize=11;align=left;verticalAlign=top;spacing=6;fillColor=#ffffff;strokeColor=#b85450;whiteSpace=wrap;html=1;" value="&lt;b&gt;Standard few-shot prompting&lt;/b&gt;&lt;br&gt;Question and answer pairs with no reasoning; fails on multi-step problems" vertex="1">
  <mxGeometry height="56" width="246" x="12" y="192" as="geometry" />
</mxCell>
<mxCell id="sec2" parent="1" style="swimlane;startSize=30;rounded=1;arcSize=3;fontSize=14;fontStyle=1;fillColor=#dae8fc;strokeColor=#6c8ebf;swimlaneFillColor=#f3f8fe;whiteSpace=wrap;html=1;" value="2. Method: Chain-of-Thought (CoT) Prompting" vertex="1">
  <mxGeometry height="260" width="440" x="340" y="58" as="geometry" />
</mxCell>
<mxCell id="m1" parent="sec2" style="rounded=1;arcSize=6;fontSize=12;align=left;verticalAlign=top;spacing=8;fillColor=#f5f5f5;strokeColor=#999999;whiteSpace=wrap;html=1;" value="&lt;b&gt;Standard prompting&lt;/b&gt;&lt;br&gt;&lt;br&gt;Q: Roger has 5 balls. He buys 2 cans of 3 balls. How many now?&lt;br&gt;A: 11.&lt;br&gt;&lt;br&gt;&lt;font color=&quot;#777777&quot;&gt;Answer only, no steps shown&lt;/font&gt;" vertex="1">
  <mxGeometry height="160" width="200" x="12" y="40" as="geometry" />
</mxCell>
<mxCell id="m2" parent="sec2" style="rounded=1;arcSize=6;fontSize=12;align=left;verticalAlign=top;spacing=8;fillColor=#ffffff;strokeColor=#6c8ebf;strokeWidth=2;whiteSpace=wrap;html=1;" value="&lt;b&gt;Chain-of-thought prompting&lt;/b&gt;&lt;br&gt;&lt;br&gt;Q: (same question)&lt;br&gt;A: &lt;font color=&quot;#1f5fa8&quot;&gt;&lt;i&gt;Roger started with 5 balls. 2 cans of 3 tennis balls each is 6 tennis balls. 5 + 6 = 11.&lt;/i&gt;&lt;/font&gt; The answer is 11.&lt;br&gt;&lt;br&gt;&lt;font color=&quot;#777777&quot;&gt;Blue: reasoning steps&lt;/font&gt;" vertex="1">
  <mxGeometry height="160" width="200" x="228" y="40" as="geometry" />
</mxCell>
<mxCell id="m3" parent="sec2" style="rounded=1;arcSize=6;fontSize=11;spacing=6;fillColor=#dae8fc;strokeColor=#6c8ebf;verticalAlign=middle;align=center;whiteSpace=wrap;html=1;" value="Only the exemplars change, with no finetuning. For new questions, the model writes its own reasoning steps before answering." vertex="1">
  <mxGeometry height="40" width="416" x="12" y="210" as="geometry" />
</mxCell>
<mxCell id="sec3" parent="1" style="swimlane;startSize=30;rounded=1;arcSize=3;fontSize=14;fontStyle=1;fillColor=#e1d5e7;strokeColor=#9673a6;swimlaneFillColor=#f8f4fa;whiteSpace=wrap;html=1;" value="3. Experimental Setup" vertex="1">
  <mxGeometry height="122" width="760" x="20" y="356" as="geometry" />
</mxCell>
<mxCell id="s1" parent="sec3" style="rounded=1;arcSize=6;fontSize=11;align=left;verticalAlign=top;spacing=6;fillColor=#ffffff;strokeColor=#9673a6;whiteSpace=wrap;html=1;" value="&lt;b&gt;Models&lt;/b&gt;&lt;br&gt;GPT-3 175B, LaMDA 137B, PaLM 540B, UL2 20B, Codex" vertex="1">
  <mxGeometry height="70" width="200" x="12" y="40" as="geometry" />
</mxCell>
<mxCell id="s0" parent="sec3" style="text;fontSize=11;fontStyle=1;fontColor=#666666;verticalAlign=middle;whiteSpace=wrap;html=1;" value="Benchmarks in 3 reasoning domains" vertex="1">
  <mxGeometry height="18" width="522" x="226" y="40" as="geometry" />
</mxCell>
<mxCell id="s2" parent="sec3" style="rounded=1;arcSize=6;fontSize=11;align=left;verticalAlign=top;spacing=6;fillColor=#ffffff;strokeColor=#9673a6;whiteSpace=wrap;html=1;" value="&lt;b&gt;Arithmetic&lt;/b&gt;&lt;br&gt;GSM8K, SVAMP, ASDiv, AQuA, MAWPS" vertex="1">
  <mxGeometry height="50" width="168" x="226" y="60" as="geometry" />
</mxCell>
<mxCell id="s3" parent="sec3" style="rounded=1;arcSize=6;fontSize=11;align=left;verticalAlign=top;spacing=6;fillColor=#ffffff;strokeColor=#9673a6;whiteSpace=wrap;html=1;" value="&lt;b&gt;Commonsense&lt;/b&gt;&lt;br&gt;CSQA, StrategyQA, Date, Sports" vertex="1">
  <mxGeometry height="50" width="168" x="403" y="60" as="geometry" />
</mxCell>
<mxCell id="s4" parent="sec3" style="rounded=1;arcSize=6;fontSize=11;align=left;verticalAlign=top;spacing=6;fillColor=#ffffff;strokeColor=#9673a6;whiteSpace=wrap;html=1;" value="&lt;b&gt;Symbolic&lt;/b&gt;&lt;br&gt;Last Letter Concatenation, Coin Flip" vertex="1">
  <mxGeometry height="50" width="168" x="580" y="60" as="geometry" />
</mxCell>
<mxCell id="sec4" parent="1" style="swimlane;startSize=30;rounded=1;arcSize=3;fontSize=14;fontStyle=1;fillColor=#d5e8d4;strokeColor=#82b366;swimlaneFillColor=#f4faf2;whiteSpace=wrap;html=1;" value="4. Key Results" vertex="1">
  <mxGeometry height="306" width="760" x="20" y="516" as="geometry" />
</mxCell>
<mxCell id="r1" parent="sec4" style="rounded=1;arcSize=6;fillColor=#ffffff;strokeColor=#82b366;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="148" width="420" x="12" y="40" as="geometry" />
</mxCell>
<mxCell id="r1t" parent="sec4" style="text;fontSize=12;fontStyle=1;align=left;verticalAlign=middle;whiteSpace=wrap;html=1;" value="Arithmetic: GSM8K accuracy, PaLM 540B" vertex="1">
  <mxGeometry height="20" width="400" x="22" y="46" as="geometry" />
</mxCell>
<mxCell id="b1l" parent="sec4" style="text;align=right;verticalAlign=middle;fontSize=11;whiteSpace=wrap;html=1;" value="Standard prompting" vertex="1">
  <mxGeometry height="20" width="134" x="22" y="74" as="geometry" />
</mxCell>
<mxCell id="b1" parent="sec4" style="rounded=0;strokeColor=none;fillColor=#bfbfbf;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="20" width="47" x="164" y="74" as="geometry" />
</mxCell>
<mxCell id="b1v" parent="sec4" style="text;align=left;verticalAlign=middle;fontSize=11;whiteSpace=wrap;html=1;" value="17.9%" vertex="1">
  <mxGeometry height="20" width="104" x="217" y="74" as="geometry" />
</mxCell>
<mxCell id="b2l" parent="sec4" style="text;align=right;verticalAlign=middle;fontSize=11;whiteSpace=wrap;html=1;" value="Finetuned GPT-3" vertex="1">
  <mxGeometry height="20" width="134" x="22" y="102" as="geometry" />
</mxCell>
<mxCell id="b2" parent="sec4" style="rounded=0;strokeColor=none;fillColor=#8c8c8c;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="20" width="143" x="164" y="102" as="geometry" />
</mxCell>
<mxCell id="b2v" parent="sec4" style="text;align=left;verticalAlign=middle;fontSize=11;whiteSpace=wrap;html=1;" value="55% (prior best)" vertex="1">
  <mxGeometry height="20" width="104" x="313" y="102" as="geometry" />
</mxCell>
<mxCell id="b3l" parent="sec4" style="text;align=right;verticalAlign=middle;fontSize=11;fontStyle=1;whiteSpace=wrap;html=1;" value="Chain-of-thought" vertex="1">
  <mxGeometry height="20" width="134" x="22" y="130" as="geometry" />
</mxCell>
<mxCell id="b3" parent="sec4" style="rounded=0;strokeColor=none;fillColor=#82b366;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="20" width="148" x="164" y="130" as="geometry" />
</mxCell>
<mxCell id="b3v" parent="sec4" style="text;align=left;verticalAlign=middle;fontSize=11;whiteSpace=wrap;html=1;" value="&lt;b&gt;56.9% (new best)&lt;/b&gt;" vertex="1">
  <mxGeometry height="20" width="104" x="318" y="130" as="geometry" />
</mxCell>
<mxCell id="b4l" parent="sec4" style="text;align=right;verticalAlign=middle;fontSize=11;whiteSpace=wrap;html=1;" value="CoT + calculator" vertex="1">
  <mxGeometry height="20" width="134" x="22" y="158" as="geometry" />
</mxCell>
<mxCell id="b4" parent="sec4" style="rounded=0;strokeColor=none;fillColor=#4e8a3e;whiteSpace=wrap;html=1;" value="" vertex="1">
  <mxGeometry height="20" width="152" x="164" y="158" as="geometry" />
</mxCell>
<mxCell id="b4v" parent="sec4" style="text;align=left;verticalAlign=middle;fontSize=11;whiteSpace=wrap;html=1;" value="58.6%" vertex="1">
  <mxGeometry height="20" width="100" x="322" y="158" as="geometry" />
</mxCell>
<mxCell id="r2" parent="sec4" style="rounded=1;arcSize=6;fontSize=12;align=left;verticalAlign=top;spacing=8;fillColor=#ffffff;strokeColor=#82b366;whiteSpace=wrap;html=1;" value="&lt;b&gt;Commonsense (PaLM 540B)&lt;/b&gt;&lt;br&gt;&lt;br&gt;• StrategyQA: 75.6%, above the prior best of 69.4%&lt;br&gt;• Sports Understanding: 95.4%, above an unaided sports enthusiast (84%)&lt;br&gt;• CSQA: small gain, since many questions need no multi-step logic" vertex="1">
  <mxGeometry height="148" width="302" x="446" y="40" as="geometry" />
</mxCell>
<mxCell id="r3" parent="sec4" style="rounded=1;arcSize=6;fontSize=12;align=left;verticalAlign=top;spacing=8;fillColor=#ffffff;strokeColor=#82b366;whiteSpace=wrap;html=1;" value="&lt;b&gt;Symbolic: out-of-domain generalization&lt;/b&gt;&lt;br&gt;&lt;br&gt;• Coin Flip exemplars show only 2 flips&lt;br&gt;• With CoT, models track coins flipped 3 or 4 times&lt;br&gt;• Standard prompting fails on these longer sequences" vertex="1">
  <mxGeometry height="96" width="736" x="12" y="198" as="geometry" />
</mxCell>
<mxCell id="sec5" parent="1" style="swimlane;startSize=30;rounded=1;arcSize=3;fontSize=14;fontStyle=1;fillColor=#ffe6cc;strokeColor=#d79b00;swimlaneFillColor=#fffaf3;whiteSpace=wrap;html=1;" value="5. Emergent Ability of Scale" vertex="1">
  <mxGeometry height="216" width="240" x="20" y="860" as="geometry" />
</mxCell>
<mxCell id="small" parent="sec5" style="rounded=1;arcSize=6;fontSize=11;spacing=6;align=center;verticalAlign=middle;fillColor=#f8cecc;strokeColor=#b85450;whiteSpace=wrap;html=1;" value="&lt;b&gt;Small models&lt;br&gt;(under 10B)&lt;/b&gt;&lt;br&gt;No gain, often worse: fluent but illogical reasoning" vertex="1">
  <mxGeometry height="62" width="216" x="12" y="40" as="geometry" />
</mxCell>
<mxCell id="large" parent="sec5" style="rounded=1;arcSize=6;fontSize=11;spacing=6;align=center;verticalAlign=middle;fillColor=#d5e8d4;strokeColor=#82b366;whiteSpace=wrap;html=1;" value="&lt;b&gt;Large models&lt;br&gt;(about 100B+)&lt;/b&gt;&lt;br&gt;Big gains, e.g. GPT-3 175B and PaLM 540B" vertex="1">
  <mxGeometry height="62" width="216" x="12" y="142" as="geometry" />
</mxCell>
<mxCell id="scaleTxt" parent="sec5" style="text;align=center;verticalAlign=middle;fontSize=10;fontColor=#666666;whiteSpace=wrap;html=1;" value="scale up" vertex="1">
  <mxGeometry height="16" width="56" x="128" y="114" as="geometry" />
</mxCell>
<mxCell id="eScale" edge="1" parent="1" source="small" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#666666;strokeWidth=2;endArrow=block;endFill=1;exitX=0.5;exitY=1;entryX=0.5;entryY=0;html=1;" target="large">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="sec6" parent="1" style="swimlane;startSize=30;rounded=1;arcSize=3;fontSize=14;fontStyle=1;fillColor=#ffe6cc;strokeColor=#d79b00;swimlaneFillColor=#fffaf3;whiteSpace=wrap;html=1;" value="6. Why It Works: Ablations" vertex="1">
  <mxGeometry height="216" width="240" x="280" y="860" as="geometry" />
</mxCell>
<mxCell id="a1" parent="sec6" style="rounded=1;arcSize=10;fontSize=11;align=left;verticalAlign=middle;spacingLeft=8;fillColor=#ffffff;strokeColor=#d79b00;whiteSpace=wrap;html=1;" value="&lt;b&gt;Equation only&lt;/b&gt; (no words): worse than CoT" vertex="1">
  <mxGeometry height="34" width="216" x="12" y="38" as="geometry" />
</mxCell>
<mxCell id="a2" parent="sec6" style="rounded=1;arcSize=10;fontSize=11;align=left;verticalAlign=middle;spacingLeft=8;fillColor=#ffffff;strokeColor=#d79b00;whiteSpace=wrap;html=1;" value="&lt;b&gt;Dots only&lt;/b&gt; (extra compute, no content): no gain" vertex="1">
  <mxGeometry height="34" width="216" x="12" y="76" as="geometry" />
</mxCell>
<mxCell id="a3" parent="sec6" style="rounded=1;arcSize=10;fontSize=11;align=left;verticalAlign=middle;spacingLeft=8;fillColor=#ffffff;strokeColor=#d79b00;whiteSpace=wrap;html=1;" value="&lt;b&gt;Reasoning after the answer&lt;/b&gt;: same as baseline" vertex="1">
  <mxGeometry height="34" width="216" x="12" y="114" as="geometry" />
</mxCell>
<mxCell id="a4" parent="sec6" style="text;fontSize=11;fontStyle=1;fontColor=#b46504;align=center;verticalAlign=middle;whiteSpace=wrap;html=1;" value="Takeaway: the reasoning steps themselves matter, and they must come before the answer." vertex="1">
  <mxGeometry height="52" width="216" x="12" y="152" as="geometry" />
</mxCell>
<mxCell id="sec7" parent="1" style="swimlane;startSize=30;rounded=1;arcSize=3;fontSize=14;fontStyle=1;fillColor=#ffe6cc;strokeColor=#d79b00;swimlaneFillColor=#fffaf3;whiteSpace=wrap;html=1;" value="7. Error Analysis and Robustness" vertex="1">
  <mxGeometry height="216" width="240" x="540" y="860" as="geometry" />
</mxCell>
<mxCell id="er1" parent="sec7" style="rounded=1;arcSize=10;fontSize=11;align=left;verticalAlign=middle;spacingLeft=8;fillColor=#ffffff;strokeColor=#d79b00;whiteSpace=wrap;html=1;" value="&lt;b&gt;Math error types&lt;/b&gt;: semantic understanding, one step missing, calculation errors" vertex="1">
  <mxGeometry height="52" width="216" x="12" y="38" as="geometry" />
</mxCell>
<mxCell id="er2" parent="sec7" style="rounded=1;arcSize=10;fontSize=11;align=left;verticalAlign=middle;spacingLeft=8;fillColor=#ffffff;strokeColor=#d79b00;whiteSpace=wrap;html=1;" value="&lt;b&gt;PaLM 62B to 540B&lt;/b&gt;: far fewer semantic and missing-step errors" vertex="1">
  <mxGeometry height="52" width="216" x="12" y="96" as="geometry" />
</mxCell>
<mxCell id="er3" parent="sec7" style="rounded=1;arcSize=10;fontSize=11;align=left;verticalAlign=middle;spacingLeft=8;fillColor=#ffffff;strokeColor=#d79b00;whiteSpace=wrap;html=1;" value="&lt;b&gt;Robust&lt;/b&gt; to different annotators and exemplars; prompt style still causes some variance" vertex="1">
  <mxGeometry height="52" width="216" x="12" y="154" as="geometry" />
</mxCell>
<mxCell id="concl" parent="1" style="rounded=1;arcSize=20;fillColor=#1e4e79;strokeColor=none;fontColor=#ffffff;fontSize=13;whiteSpace=wrap;html=1;" value="&lt;b&gt;Conclusion:&lt;/b&gt; asking a model to show its work unlocks multi-step reasoning without finetuning, and this reasoning is an emergent ability of sufficiently large language models." vertex="1">
  <mxGeometry height="50" width="760" x="20" y="1088" as="geometry" />
</mxCell>
<mxCell id="e12" edge="1" parent="1" source="sec1" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#666666;strokeWidth=2;endArrow=block;endFill=1;exitX=1;exitY=0.5;entryX=0;entryY=0.5;html=1;" target="sec2">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e23" edge="1" parent="1" source="sec2" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#666666;strokeWidth=2;endArrow=block;endFill=1;exitX=0.5;exitY=1;entryX=0.7105;entryY=0;html=1;" target="sec3">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e34" edge="1" parent="1" source="sec3" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#666666;strokeWidth=2;endArrow=block;endFill=1;exitX=0.5;exitY=1;entryX=0.5;entryY=0;html=1;" target="sec4">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e45" edge="1" parent="1" source="sec4" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#666666;strokeWidth=2;endArrow=block;endFill=1;exitX=0.1579;exitY=1;entryX=0.5;entryY=0;html=1;" target="sec5">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e46" edge="1" parent="1" source="sec4" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#666666;strokeWidth=2;endArrow=block;endFill=1;exitX=0.5;exitY=1;entryX=0.5;entryY=0;html=1;" target="sec6">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
<mxCell id="e47" edge="1" parent="1" source="sec4" style="edgeStyle=orthogonalEdgeStyle;strokeColor=#666666;strokeWidth=2;endArrow=block;endFill=1;exitX=0.8421;exitY=1;entryX=0.5;entryY=0;html=1;" target="sec7">
  <mxGeometry relative="1" as="geometry" />
</mxCell>`

/** A cat, drawn again with the shapes excalidraw has. */
export const CAT_DIAGRAM = `[
  {
    "id": "shadow",
    "type": "ellipse",
    "x": 240.0,
    "y": 522.0,
    "width": 380.0,
    "height": 36.0,
    "angle": 0.0,
    "backgroundColor": "#F3E9DC",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "tailTip",
    "type": "ellipse",
    "x": 577.0,
    "y": 332.0,
    "width": 26.0,
    "height": 26.0,
    "angle": 0.0,
    "backgroundColor": "#E8913F",
    "strokeColor": "#C9772E",
    "fillStyle": "solid",
    "strokeWidth": 3,
    "strokeStyle": "solid"
  },
  {
    "id": "body",
    "type": "ellipse",
    "x": 280.0,
    "y": 300.0,
    "width": 240.0,
    "height": 240.0,
    "angle": 0.0,
    "backgroundColor": "#FFB570",
    "strokeColor": "#C9772E",
    "fillStyle": "solid",
    "strokeWidth": 3,
    "strokeStyle": "solid"
  },
  {
    "id": "belly",
    "type": "ellipse",
    "x": 340.0,
    "y": 360.0,
    "width": 120.0,
    "height": 150.0,
    "angle": 0.0,
    "backgroundColor": "#FFF1DE",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "pawL",
    "type": "ellipse",
    "x": 322.0,
    "y": 500.0,
    "width": 70.0,
    "height": 44.0,
    "angle": 0.0,
    "backgroundColor": "#FFB570",
    "strokeColor": "#C9772E",
    "fillStyle": "solid",
    "strokeWidth": 3,
    "strokeStyle": "solid"
  },
  {
    "id": "pawR",
    "type": "ellipse",
    "x": 408.0,
    "y": 500.0,
    "width": 70.0,
    "height": 44.0,
    "angle": 0.0,
    "backgroundColor": "#FFB570",
    "strokeColor": "#C9772E",
    "fillStyle": "solid",
    "strokeWidth": 3,
    "strokeStyle": "solid"
  },
  {
    "id": "collar",
    "type": "rectangle",
    "x": 322.0,
    "y": 330.0,
    "width": 156.0,
    "height": 20.0,
    "angle": 0.0,
    "backgroundColor": "#4FB3BF",
    "strokeColor": "#2E8C97",
    "fillStyle": "solid",
    "strokeWidth": 2,
    "strokeStyle": "solid"
  },
  {
    "id": "earL",
    "type": "diamond",
    "x": 262.0,
    "y": 68.0,
    "width": 110.0,
    "height": 110.0,
    "angle": -0.3141592653589793,
    "backgroundColor": "#FFB570",
    "strokeColor": "#C9772E",
    "fillStyle": "solid",
    "strokeWidth": 3,
    "strokeStyle": "solid"
  },
  {
    "id": "earR",
    "type": "diamond",
    "x": 428.0,
    "y": 68.0,
    "width": 110.0,
    "height": 110.0,
    "angle": 0.3141592653589793,
    "backgroundColor": "#FFB570",
    "strokeColor": "#C9772E",
    "fillStyle": "solid",
    "strokeWidth": 3,
    "strokeStyle": "solid"
  },
  {
    "id": "earInL",
    "type": "diamond",
    "x": 288.0,
    "y": 94.0,
    "width": 58.0,
    "height": 66.0,
    "angle": -0.3141592653589793,
    "backgroundColor": "#FFB3C6",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "earInR",
    "type": "diamond",
    "x": 454.0,
    "y": 94.0,
    "width": 58.0,
    "height": 66.0,
    "angle": 0.3141592653589793,
    "backgroundColor": "#FFB3C6",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "head",
    "type": "ellipse",
    "x": 250.0,
    "y": 110.0,
    "width": 300.0,
    "height": 230.0,
    "angle": 0.0,
    "backgroundColor": "#FFB570",
    "strokeColor": "#C9772E",
    "fillStyle": "solid",
    "strokeWidth": 3,
    "strokeStyle": "solid"
  },
  {
    "id": "stripeM",
    "type": "rectangle",
    "x": 395.0,
    "y": 114.0,
    "width": 10.0,
    "height": 34.0,
    "angle": 0.0,
    "backgroundColor": "#E8913F",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "stripeL",
    "type": "rectangle",
    "x": 368.0,
    "y": 120.0,
    "width": 9.0,
    "height": 24.0,
    "angle": -0.20943951023931956,
    "backgroundColor": "#E8913F",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "stripeR",
    "type": "rectangle",
    "x": 423.0,
    "y": 120.0,
    "width": 9.0,
    "height": 24.0,
    "angle": 0.20943951023931956,
    "backgroundColor": "#E8913F",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "eyeL",
    "type": "ellipse",
    "x": 318.0,
    "y": 186.0,
    "width": 46.0,
    "height": 54.0,
    "angle": 0.0,
    "backgroundColor": "#3D2B1F",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "eyeR",
    "type": "ellipse",
    "x": 436.0,
    "y": 186.0,
    "width": 46.0,
    "height": 54.0,
    "angle": 0.0,
    "backgroundColor": "#3D2B1F",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "shineL1",
    "type": "ellipse",
    "x": 334.0,
    "y": 194.0,
    "width": 18.0,
    "height": 18.0,
    "angle": 0.0,
    "backgroundColor": "#FFFFFF",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "shineL2",
    "type": "ellipse",
    "x": 325.0,
    "y": 220.0,
    "width": 8.0,
    "height": 8.0,
    "angle": 0.0,
    "backgroundColor": "#FFFFFF",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "shineR1",
    "type": "ellipse",
    "x": 452.0,
    "y": 194.0,
    "width": 18.0,
    "height": 18.0,
    "angle": 0.0,
    "backgroundColor": "#FFFFFF",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "shineR2",
    "type": "ellipse",
    "x": 443.0,
    "y": 220.0,
    "width": 8.0,
    "height": 8.0,
    "angle": 0.0,
    "backgroundColor": "#FFFFFF",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "blushL",
    "type": "ellipse",
    "x": 296.0,
    "y": 246.0,
    "width": 42.0,
    "height": 22.0,
    "angle": 0.0,
    "backgroundColor": "#FFB3C6",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "blushR",
    "type": "ellipse",
    "x": 462.0,
    "y": 246.0,
    "width": 42.0,
    "height": 22.0,
    "angle": 0.0,
    "backgroundColor": "#FFB3C6",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "nose",
    "type": "diamond",
    "x": 389.0,
    "y": 248.0,
    "width": 22.0,
    "height": 15.0,
    "angle": 0.0,
    "backgroundColor": "#FF8FAB",
    "strokeColor": "#D96A88",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "bell",
    "type": "ellipse",
    "x": 389.0,
    "y": 340.0,
    "width": 22.0,
    "height": 22.0,
    "angle": 0.0,
    "backgroundColor": "#FFD54F",
    "strokeColor": "#C9A227",
    "fillStyle": "solid",
    "strokeWidth": 2,
    "strokeStyle": "solid"
  },
  {
    "id": "bubble",
    "type": "ellipse",
    "x": 560.0,
    "y": 70.0,
    "width": 150.0,
    "height": 90.0,
    "angle": 0.0,
    "backgroundColor": "#FFFFFF",
    "strokeColor": "#C9772E",
    "fillStyle": "solid",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "label": {
      "text": "Meow!",
      "fontSize": 16
    }
  },
  {
    "id": "heart1",
    "type": "diamond",
    "x": 610.0,
    "y": 190.0,
    "width": 28.0,
    "height": 26.0,
    "angle": 0.0,
    "backgroundColor": "#FF7A9A",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "heart2",
    "type": "diamond",
    "x": 180.0,
    "y": 130.0,
    "width": 22.0,
    "height": 20.0,
    "angle": 0.0,
    "backgroundColor": "#FFB3C6",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "star1",
    "type": "diamond",
    "x": 170.0,
    "y": 360.0,
    "width": 26.0,
    "height": 26.0,
    "angle": 0.0,
    "backgroundColor": "#FFD54F",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "star2",
    "type": "diamond",
    "x": 660.0,
    "y": 460.0,
    "width": 20.0,
    "height": 20.0,
    "angle": 0.0,
    "backgroundColor": "#FFD54F",
    "strokeColor": "transparent",
    "fillStyle": "solid",
    "strokeWidth": 1,
    "strokeStyle": "solid"
  },
  {
    "id": "tailOut",
    "type": "arrow",
    "x": 480.0,
    "y": 345.0,
    "width": 110.0,
    "height": 155.0,
    "strokeColor": "#C9772E",
    "strokeWidth": 26,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "tailIn",
    "type": "arrow",
    "x": 480.0,
    "y": 345.0,
    "width": 110.0,
    "height": 155.0,
    "strokeColor": "#FFB570",
    "strokeWidth": 20,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "toe1",
    "type": "arrow",
    "x": 347.0,
    "y": 530.0,
    "width": 0.0,
    "height": 10.0,
    "strokeColor": "#C9772E",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "toe2",
    "type": "arrow",
    "x": 367.0,
    "y": 530.0,
    "width": 0.0,
    "height": 10.0,
    "strokeColor": "#C9772E",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "toe3",
    "type": "arrow",
    "x": 433.0,
    "y": 530.0,
    "width": 0.0,
    "height": 10.0,
    "strokeColor": "#C9772E",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "toe4",
    "type": "arrow",
    "x": 453.0,
    "y": 530.0,
    "width": 0.0,
    "height": 10.0,
    "strokeColor": "#C9772E",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "mouth",
    "type": "arrow",
    "x": 382.0,
    "y": 270.0,
    "width": 36.0,
    "height": 0.0,
    "strokeColor": "#7A4A2A",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "wL1",
    "type": "arrow",
    "x": 212.0,
    "y": 244.0,
    "width": 80.0,
    "height": 12.0,
    "strokeColor": "#7A4A2A",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "wL2",
    "type": "arrow",
    "x": 206.0,
    "y": 266.0,
    "width": 86.0,
    "height": 2.0,
    "strokeColor": "#7A4A2A",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "wL3",
    "type": "arrow",
    "x": 212.0,
    "y": 276.0,
    "width": 80.0,
    "height": 16.0,
    "strokeColor": "#7A4A2A",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "wR1",
    "type": "arrow",
    "x": 508.0,
    "y": 244.0,
    "width": 80.0,
    "height": 12.0,
    "strokeColor": "#7A4A2A",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "wR2",
    "type": "arrow",
    "x": 508.0,
    "y": 266.0,
    "width": 86.0,
    "height": 2.0,
    "strokeColor": "#7A4A2A",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  },
  {
    "id": "wR3",
    "type": "arrow",
    "x": 508.0,
    "y": 276.0,
    "width": 80.0,
    "height": 16.0,
    "strokeColor": "#7A4A2A",
    "strokeWidth": 2,
    "strokeStyle": "solid",
    "endArrowhead": "none"
  }
]`

