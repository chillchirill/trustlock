// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IAccessErc20 {
    function allowance(
        address owner,
        address spender
    ) external view returns (uint256);

    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) external returns (bool);
}

contract CreatorAccess {
    address public immutable owner;
    address public immutable usdt;
    address public immutable usdc;
    address public immutable eurc;

    mapping(address => bool) public canCreate;

    uint256 public ethPrice;
    uint256 public usdtPrice;
    uint256 public usdcPrice;
    uint256 public eurcPrice;

    event priceUpdated(bytes32 indexed asset, uint256 value);
    event paid(address indexed account, address indexed token, uint256 amount);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor(address _usdt, address _usdc, address _eurc) {
        require(_usdt != address(0), "usdt is zero");
        require(_usdc != address(0), "usdc is zero");
        require(_eurc != address(0), "eurc is zero");

        owner = msg.sender;
        usdt = _usdt;
        usdc = _usdc;
        eurc = _eurc;
    }

    function setEthPrice(uint256 value) external onlyOwner {
        ethPrice = value;
        emit priceUpdated("ETH", value);
    }

    function setUsdtPrice(uint256 value) external onlyOwner {
        usdtPrice = value;
        emit priceUpdated("USDT", value);
    }

    function setUsdcPrice(uint256 value) external onlyOwner {
        usdcPrice = value;
        emit priceUpdated("USDC", value);
    }

    function setEurcPrice(uint256 value) external onlyOwner {
        eurcPrice = value;
        emit priceUpdated("EURC", value);
    }

    function getPrices()
        external
        view
        returns (
            uint256 eth,
            uint256 usdtAmount,
            uint256 usdcAmount,
            uint256 eurcAmount
        )
    {
        return (ethPrice, usdtPrice, usdcPrice, eurcPrice);
    }

    function payEth() external payable {
        require(!canCreate[msg.sender], "already allowed");
        // require(ethPrice > 0, "price is zero");
        require(msg.value >= ethPrice, "not enough eth");

        canCreate[msg.sender] = true;

        (bool ownerOk, ) = owner.call{value: ethPrice}("");
        require(ownerOk, "owner eth transfer failed");

        uint256 extra = msg.value - ethPrice;
        if (extra > 0) {
            (bool refundOk, ) = msg.sender.call{value: extra}("");
            require(refundOk, "refund failed");
        }

        emit paid(msg.sender, address(0), ethPrice);
    }

    function payErc20(address token) external {
        require(!canCreate[msg.sender], "already allowed");

        uint256 price = _priceForToken(token);
        // require(price > 0, "price is zero");
        require(
            IAccessErc20(token).allowance(msg.sender, address(this)) >= price,
            "not enough allowance"
        );

        _safeTransferFrom(token, msg.sender, owner, price);

        canCreate[msg.sender] = true;
        emit paid(msg.sender, token, price);
    }

    function _priceForToken(address token) internal view returns (uint256) {
        if (token == usdt) {
            return usdtPrice;
        }

        if (token == usdc) {
            return usdcPrice;
        }

        if (token == eurc) {
            return eurcPrice;
        }

        revert("unsupported token");
    }

    function _safeTransferFrom(
        address token,
        address from,
        address to,
        uint256 amount
    ) internal {
        (bool success, bytes memory data) = token.call(
            abi.encodeWithSelector(
                IAccessErc20.transferFrom.selector,
                from,
                to,
                amount
            )
        );

        require(success, "transferFrom failed");

        if (data.length > 0) {
            require(abi.decode(data, (bool)), "transferFrom returned false");
        }
    }
}
