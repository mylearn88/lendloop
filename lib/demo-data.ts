export interface DemoTool { id: string; name: string; category: string; condition: string; description: string; status: "available" | "on_loan" | "removed"; ownerName: string; trustedLender: boolean }
export const DEMO_TOOLS: DemoTool[] = [
  { id: "demo-1", name: "Cordless drill", category: "power tools", condition: "excellent", description: "18V drill with two batteries and bit set.", status: "available", ownerName: "Demo neighbour", trustedLender: true },
  { id: "demo-2", name: "Extension ladder", category: "garden", condition: "good", description: "3.5m aluminium ladder.", status: "available", ownerName: "Demo neighbour", trustedLender: false },
  { id: "demo-3", name: "Stand mixer", category: "kitchen", condition: "excellent", description: "5L stand mixer with whisk and hook.", status: "on_loan", ownerName: "Demo neighbour", trustedLender: true },
  { id: "demo-4", name: "Four-person tent", category: "camping", condition: "good", description: "Waterproof tent, footprint included.", status: "available", ownerName: "Demo neighbour", trustedLender: false },
  { id: "demo-5", name: "Pressure washer", category: "cleaning", condition: "fair", description: "Works well; short hose.", status: "available", ownerName: "Demo neighbour", trustedLender: false },
];
