// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract CryptoGateway {
    //address allowed to withdraw funds
    address payable public owner;

    //payer: the address sent the payment
    //amount: the amount of wei sent
    //orderId:
    //timestamp: block timestamp of the payment

    event PaymentReceived(
        address indexed payer,
        uint256 amount,
        string orderId,
        uint256 timestamp
       );

    // sets the deployer as the contract owner
    constructor() {
        owner = payable(msg.sender);
    }

    
    function payWithNativeToken(string memory orderId) external payable {
        require(msg.value > 0, "Amount must be > 0"); // چک میکنیم مبلغ صفر نباشه
        
        // ثبت رسید پرداخت
        emit PaymentReceived(msg.sender, msg.value, orderId, block.timestamp);
    }

    //تابع برداشت: فقط مالک می‌تونه موجودی قرارداد رو برداره
    function withdrawNative() external {
        require(msg.sender == owner, "Only owner can withdraw"); // چک میکنیم فقط مالک باشه

        uint256 balance = address(this).balance; // موجودی فعلی قرارداد
        require(balance > 0, "No funds to withdraw"); // چک میکنیم پولی وجود داره

        // انتقال امن پول با متد call (جلوگیری از حمله Reentrancy)
        (bool success, ) = owner.call{value: balance}("");
        require(success, "Transfer failed");
    }
}