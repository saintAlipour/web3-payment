"use client";

import { useState, useEffect } from "react";
import { ethers } from "ethers";

declare global {
  interface Window {
    ethereum?: any;
  }
}

// Deployed contract address (update after redeploying).
const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

// Minimal ABI: only the parts the frontend needs.
const ABI = [
  {
    inputs: [],
    stateMutability: "nonpayable",
    type: "constructor",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "payer", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      { indexed: false, internalType: "string", name: "orderId", type: "string" },
      { indexed: false, internalType: "uint256", name: "timestamp", type: "uint256" },
    ],
    name: "PaymentReceived",
    type: "event",
  },
  {
    inputs: [],
    name: "owner",
    outputs: [{ internalType: "address payable", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "string", name: "orderId", type: "string" }],
    name: "payWithNativeToken",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [],
    name: "withdrawNative",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
];

// Hardhat local chain id.
const TARGET_CHAIN_ID = BigInt(31337);

export default function Home() {
  const [account, setAccount] = useState("");
  const [amount, setAmount] = useState("0.001");
  const [orderId, setOrderId] = useState("ORDER-001");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [txHash, setTxHash] = useState("");

  // On mount: auto-reconnect if the wallet is already connected,
  // and listen for account changes in MetaMask.
  useEffect(() => {
    const checkConnection = async () => {
      if (window.ethereum) {
        try {
          const accounts = await window.ethereum.request({ method: "eth_accounts" });
          if (accounts.length > 0) setAccount(accounts[0]);
        } catch {
          // Ignore if the wallet is locked or not available.
        }
      }
    };

    checkConnection();

    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (accounts: string[]) => {
        setAccount(accounts.length > 0 ? accounts[0] : "");
      });
    }
  }, []);

  // Request access to the user's wallet and set the account.
  const connectWallet = async () => {
    if (typeof window !== "undefined" && window.ethereum) {
      try {
        const accounts = await window.ethereum.request({
          method: "eth_requestAccounts",
        });
        setAccount(accounts[0]);
        setStatus("");
      } catch {
        setStatus("Failed to connect. Please unlock MetaMask and try again.");
      }
    } else {
      setStatus("MetaMask is not installed. Please install the extension.");
    }
  };

  // Send the payment transaction.
  const handlePayment = async () => {
    if (!window.ethereum) return;

    // Validate amount before calling parseEther (which would throw on empty).
    if (!amount || parseFloat(amount) <= 0) {
      setStatus("Please enter a valid amount.");
      return;
    }
    if (!orderId.trim()) {
      setStatus("Please enter an Order ID.");
      return;
    }

    try {
      setLoading(true);
      setStatus("Checking network...");
      setTxHash("");

      const provider = new ethers.BrowserProvider(window.ethereum);
      const network = await provider.getNetwork();

      // Guard against sending the transaction on the wrong chain.
      if (network.chainId !== TARGET_CHAIN_ID) {
        setStatus("Error: Wrong network. Please switch to Hardhat Local.");
        return;
      }

      setStatus("Waiting for transaction approval in MetaMask...");
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);

      const parsedAmount = ethers.parseEther(amount);

      // Let ethers manage the nonce automatically (safer than manual nonce).
      const tx = await contract.payWithNativeToken(orderId, {
        value: parsedAmount,
      });

      setStatus("Waiting for network confirmation...");
      await tx.wait();

      setStatus("Payment successful!");
      setTxHash(tx.hash);

      // Reset orderId so the demo can be repeated cleanly.
      setOrderId(`ORDER-${Date.now()}`);
    } catch (error: any) {
      if (error.code === "ACTION_REJECTED") {
        setStatus("Transaction rejected by user.");
      } else {
        const errorMsg = error.reason || error.message || "Transaction failed.";
        setStatus(`Error: ${errorMsg}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center p-6 bg-slate-900 text-white font-sans"
      dir="ltr"
    >
      <div className="w-full max-w-md bg-slate-800 rounded-2xl shadow-2xl p-8 border border-slate-700">
        <h1 className="text-3xl font-bold text-center mb-2 text-blue-400">
          Crypto Gateway
        </h1>
        <p className="text-center text-slate-400 mb-8 text-sm">
          Secure Web3 Payment
        </p>

        {!account ? (
          <button
            onClick={connectWallet}
            className="w-full bg-blue-600 hover:bg-blue-500 transition-colors py-3 rounded-xl font-bold text-lg"
          >
            Connect Wallet (MetaMask)
          </button>
        ) : (
          <div className="space-y-5">
            <div className="bg-slate-700/50 p-3 rounded-lg text-xs text-center text-slate-300 border border-slate-600">
              Connected Wallet:{" "}
              <span className="font-mono text-blue-300">
                {account.slice(0, 6)}...{account.slice(-4)}
              </span>
            </div>

            <div>
              <label className="block text-sm mb-2 text-slate-300">
                Order ID
              </label>
              <input
                type="text"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full p-3 rounded-lg bg-slate-900 border border-slate-600 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm mb-2 text-slate-300">
                Amount (ETH)
              </label>
              <input
                type="number"
                step="0.001"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full p-3 rounded-lg bg-slate-900 border border-slate-600 focus:border-blue-500 outline-none"
              />
            </div>

            <button
              onClick={handlePayment}
              disabled={loading}
              className="w-full mt-4 bg-green-500 hover:bg-green-400 disabled:bg-slate-600 text-slate-900 transition-colors py-3 rounded-xl font-extrabold text-lg shadow-lg shadow-green-500/30"
            >
              {loading ? "Processing..." : "Pay with ETH"}
            </button>

            {status && (
              <div className="mt-4 p-3 rounded-lg bg-slate-900 text-center text-sm border border-slate-700 font-medium">
                {status}
              </div>
            )}

            {txHash && (
              <div className="mt-3 p-2 rounded bg-slate-900 text-[11px] font-mono break-all border border-slate-700 text-green-400">
                tx: {txHash}
              </div>
            )}
          </div>
        )}
      </div>

      <a
        href="/admin"
        className="mt-6 text-blue-400 hover:text-blue-300 text-sm underline"
      >
        Go to Admin Panel
      </a>

      <p className="mt-4 text-xs text-slate-500">Powered by Hardhat & Next.js</p>
    </main>
  );
}