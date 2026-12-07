"use client";

import { useState, useEffect } from "react";
import { ethers } from "ethers";

declare global {
  interface Window {
    ethereum?: any;
  }
}

// Deployed contract address (must match the payment page).
const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

// Minimal ABI.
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

export default function AdminPage() {
  const [account, setAccount] = useState("");
  const [contractBalance, setContractBalance] = useState("0");
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [txHash, setTxHash] = useState("");

  // Request wallet access and set the account.
  const connectWallet = async () => {
    if (window.ethereum) {
      try {
        const accounts = await window.ethereum.request({
          method: "eth_requestAccounts",
        });
        setAccount(accounts[0]);
      } catch (error) {
        console.error("Error connecting:", error);
      }
    } else {
      alert("Please install MetaMask!");
    }
  };

  // Read the contract balance and check whether the current user is the owner.
  const fetchContractData = async () => {
    if (!window.ethereum || !account) return;
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);

      // Contract balance.
      const balance = await provider.getBalance(CONTRACT_ADDRESS);
      setContractBalance(ethers.formatEther(balance));

      // Contract owner vs connected account.
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);
      const contractOwner = await contract.owner();
      setIsOwner(account.toLowerCase() === contractOwner.toLowerCase());
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  };

  // Auto-reconnect on mount and react to account changes in MetaMask.
  useEffect(() => {
    const init = async () => {
      if (window.ethereum) {
        try {
          const accounts = await window.ethereum.request({
            method: "eth_accounts",
          });
          if (accounts.length > 0) setAccount(accounts[0]);
        } catch {
          // Ignore if the wallet is unavailable.
        }
      }
    };

    init();

    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (accounts: string[]) => {
        setAccount(accounts.length > 0 ? accounts[0] : "");
        setIsOwner(false);
      });
    }
  }, []);

  // Re-fetch balance/ownership whenever the account changes.
  useEffect(() => {
    if (account) fetchContractData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);

  // Call withdrawNative on the contract (owner only).
  const handleWithdraw = async () => {
    if (!window.ethereum) return;

    try {
      setLoading(true);
      setStatus("Sending withdrawal transaction...");
      setTxHash("");

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);

// ethers handles the nonce automatically.
      const tx = await contract.withdrawNative();

      setStatus("Waiting for confirmation...");
      await tx.wait();

      setStatus("Withdrawal successful. Funds transferred to owner.");
      setTxHash(tx.hash);

      // Refresh balance after withdrawal.
      fetchContractData();
    } catch (error: any) {
      console.error(error);
      if (error.code === "ACTION_REJECTED") {
        setStatus("Transaction rejected by user.");
      } else {
        setStatus(`Error: ${error.reason || error.message || "Transaction failed."}`);
      }
    } finally {
      setLoading(false);
    }
  };

  // True when the contract has no funds (safe numeric check).
  const isEmptyBalance = parseFloat(contractBalance) === 0;

  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center p-6 bg-slate-900 text-white font-sans"
      dir="ltr"
    >
      <div className="w-full max-w-md bg-slate-800 rounded-2xl shadow-2xl p-8 border border-slate-700">
        <h1 className="text-3xl font-bold text-center mb-2 text-red-400">
          Admin Dashboard
        </h1>
        <p className="text-center text-slate-400 mb-8 text-sm">
          Contract Management
        </p>

        {!account ? (
          <button
            onClick={connectWallet}
            className="w-full bg-blue-600 hover:bg-blue-500 transition-colors py-3 rounded-xl font-bold text-lg"
          >
            Connect Wallet (MetaMask)
          </button>
        ) : (
          <div className="space-y-6">
            <div className="bg-slate-700/50 p-4 rounded-lg text-sm text-center border border-slate-600">
              <p className="text-slate-400 mb-1">Connected Wallet:</p>
              <p className="font-mono text-blue-300 break-all">{account}</p>
            </div>

            <div className="bg-slate-900 p-4 rounded-lg border border-slate-700 text-center">
              <p className="text-slate-400 text-sm mb-1">Contract Balance</p>
              <p className="text-3xl font-bold text-green-400">
                {contractBalance} ETH
              </p>
            </div>

            {isOwner ? (
              <button
                onClick={handleWithdraw}
                disabled={loading || isEmptyBalance}
                className="w-full bg-red-500 hover:bg-red-400 disabled:bg-slate-600 text-white transition-colors py-3 rounded-xl font-extrabold text-lg shadow-lg shadow-red-500/30"
              >
                {loading ? "Processing..." : "Withdraw Funds"}
              </button>
            ) : (
              <div className="bg-red-900/30 border border-red-500/50 p-4 rounded-lg text-center text-red-300 text-sm">
                You are not the contract owner. You cannot withdraw funds.
              </div>
            )}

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
        href="/"
        className="mt-6 text-blue-400 hover:text-blue-300 text-sm underline"
      >
        Back to Payment Page
      </a>
    </main>
  );
}