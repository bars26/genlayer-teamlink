/** TeamLink runs on GenLayer Studio. NEXT_PUBLIC_STUDIO_CONTRACT overrides the contract address. */

export type Network = {
  id: "studio";
  label: string;
  chainId: number;
  chainName: string;
  rpc: string;
  explorer: string;
  contract: string;
};

const STUDIO: Network = {
  id: "studio",
  label: "GenLayer Studio",
  chainId: 61999,
  chainName: "GenLayer Studio",
  rpc: "https://studio.genlayer.com/api",
  explorer: "https://explorer-studio.genlayer.com",
  contract: process.env.NEXT_PUBLIC_STUDIO_CONTRACT || "0x84E059C08ab83E7219C03126905f6b51e0FDd09e",
};

export const currentNetwork = (): Network => STUDIO;
export const hasContract = () => /^0x[0-9a-fA-F]{40}$/.test(STUDIO.contract);
export const txUrl = (hash: string) => `${STUDIO.explorer}/tx/${hash}`;
export const addressUrl = (address: string) => `${STUDIO.explorer}/address/${address}`;
