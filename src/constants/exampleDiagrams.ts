/**
 * The drawings the start cases come with.
 *
 * A case shows a picture of what it draws, so the drawing has to be there:
 * it is saved with the case and opened as it is. No model is asked and no
 * request is made — the reader sees the result at once, and may change it
 * afterwards.
 *
 * The drawings are written the way the engines read them: mermaid text, the
 * short draw.io cells the model writes, and an excalidraw element list.
 */

/** The method of the chain-of-thought paper, as a flowchart. */
export const PAPER_DIAGRAM = `flowchart TD
  Q["问题：Natalia 剪了 48 块布，Carlos 剪了比 Natalia 少一半，Joy 剪了 Carlos 的两倍，一共剪了几块？"]
  Q --> D1["直接提示：只问答案"]
  D1 --> A1["答案：120"]
  Q --> D2["少样本提示：给一个例子"]
  D2 --> A2["答案：120"]
  Q --> D3["思维链提示：给一个带推理步骤的例子"]
  D3 --> R["推理：Natalia 48 → Carlos 24 → Joy 48 → 合计 120"]
  R --> A3["答案：120"]
  A1 --> C["推理步骤越多，答案越准"]
  A2 --> C
  A3 --> C`

/** The transformer, with the attention weights shown as flowing lines. */
export const ANIMATED_DIAGRAM = `<mxCell id="2" value="输入嵌入" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" x="40" y="120" w="120" h="40"/>
<mxCell id="3" value="位置编码" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" x="190" y="120" w="120" h="40"/>
<mxCell id="4" value="多头注意力" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" x="340" y="110" w="130" h="60"/>
<mxCell id="5" value="残差连接 &amp; 层归一化" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f5f5f5;strokeColor=#666666;" x="500" y="120" w="130" h="40"/>
<mxCell id="6" value="前馈网络" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#ffe6cc;strokeColor=#d79b00;" x="660" y="120" w="120" h="40"/>
<mxCell id="7" value="输出嵌入" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" x="190" y="320" w="120" h="40"/>
<mxCell id="8" value="位置编码" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" x="340" y="320" w="120" h="40"/>
<mxCell id="9" value="掩码多头注意力" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" x="490" y="310" w="140" h="60"/>
<mxCell id="10" value="残差连接 &amp; 层归一化" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f5f5f5;strokeColor=#666666;" x="660" y="320" w="130" h="40"/>
<mxCell id="11" value="多头注意力" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" x="820" y="310" w="140" h="60"/>
<mxCell id="12" value="残差连接 &amp; 层归一化" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f5f5f5;strokeColor=#666666;" x="990" y="320" w="130" h="40"/>
<mxCell id="13" value="前馈网络" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#ffe6cc;strokeColor=#d79b00;" x="1150" y="320" w="120" h="40"/>
<mxCell id="14" value="Transformer 结构" style="text;align=center;verticalAlign=middle;fontSize=20;fontStyle=1;whiteSpace=wrap;html=1;" x="40" y="40" w="600" h="30"/>
<mxCell id="15" value="编码器" style="text;align=center;verticalAlign=middle;fontSize=16;fontStyle=1;whiteSpace=wrap;html=1;" x="40" y="80" w="200" h="24"/>
<mxCell id="16" value="解码器" style="text;align=center;verticalAlign=middle;fontSize=16;fontStyle=1;whiteSpace=wrap;html=1;" x="190" y="280" w="200" h="24"/>
<mxCell id="20" style="edgeStyle=orthogonalEdgeStyle;html=1;" source="2" target="3"/>
<mxCell id="21" style="edgeStyle=orthogonalEdgeStyle;html=1;animated=1;" source="3" target="4"/>
<mxCell id="22" style="edgeStyle=orthogonalEdgeStyle;html=1;animated=1;" source="4" target="5"/>
<mxCell id="23" style="edgeStyle=orthogonalEdgeStyle;html=1;" source="5" target="6"/>
<mxCell id="24" style="edgeStyle=orthogonalEdgeStyle;html=1;" source="7" target="8"/>
<mxCell id="25" style="edgeStyle=orthogonalEdgeStyle;html=1;animated=1;" source="8" target="9"/>
<mxCell id="26" style="edgeStyle=orthogonalEdgeStyle;html=1;animated=1;" source="9" target="10"/>
<mxCell id="27" style="edgeStyle=orthogonalEdgeStyle;html=1;animated=1;" source="10" target="11"/>
<mxCell id="28" style="edgeStyle=orthogonalEdgeStyle;html=1;animated=1;" source="11" target="12"/>
<mxCell id="29" style="edgeStyle=orthogonalEdgeStyle;html=1;" source="12" target="13"/>
<mxCell id="30" value="编码器输出" style="edgeStyle=orthogonalEdgeStyle;html=1;animated=1;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" source="6" target="11"/>`

/** The troubleshooting flowchart, as the picture shows it. */
export const FLOWCHART_DIAGRAM = `flowchart TD
  A["Lamp doesn't work"] --> B{"Lamp plugged in?"}
  B -->|No| C["Plug in lamp"]
  B -->|Yes| D{"Bulb burned out?"}
  D -->|Yes| E["Replace bulb"]
  D -->|No| F["Repair lamp"]`

/** A cat, drawn in a few shapes. */
export const CAT_DIAGRAM = `[
  { "id": "body", "type": "ellipse", "x": 130, "y": 190, "width": 180, "height": 210, "backgroundColor": "#ffd8b5", "fillStyle": "solid", "strokeColor": "#e0a56b", "strokeWidth": 2 },
  { "id": "head", "type": "ellipse", "x": 160, "y": 50, "width": 160, "height": 140, "backgroundColor": "#ffd8b5", "fillStyle": "solid", "strokeColor": "#e0a56b", "strokeWidth": 2 },
  { "id": "ear-left", "type": "ellipse", "x": 165, "y": 25, "width": 48, "height": 56, "backgroundColor": "#ffd8b5", "fillStyle": "solid", "strokeColor": "#e0a56b", "strokeWidth": 2 },
  { "id": "ear-right", "type": "ellipse", "x": 268, "y": 25, "width": 48, "height": 56, "backgroundColor": "#ffd8b5", "fillStyle": "solid", "strokeColor": "#e0a56b", "strokeWidth": 2 },
  { "id": "eye-left", "type": "ellipse", "x": 196, "y": 100, "width": 16, "height": 20, "backgroundColor": "#343a40", "fillStyle": "solid", "strokeColor": "#343a40", "strokeWidth": 1 },
  { "id": "eye-right", "type": "ellipse", "x": 268, "y": 100, "width": 16, "height": 20, "backgroundColor": "#343a40", "fillStyle": "solid", "strokeColor": "#343a40", "strokeWidth": 1 },
  { "id": "nose", "type": "ellipse", "x": 231, "y": 128, "width": 20, "height": 16, "backgroundColor": "#ff8fab", "fillStyle": "solid", "strokeColor": "#ff8fab", "strokeWidth": 1 },
  { "id": "tail", "type": "arrow", "x": 305, "y": 150, "width": 75, "height": 95, "strokeColor": "#e0a56b", "strokeWidth": 3, "strokeStyle": "solid" },
  { "id": "caption", "type": "text", "x": 160, "y": 420, "text": "今天也要画点什么", "fontSize": 20 }
]`
