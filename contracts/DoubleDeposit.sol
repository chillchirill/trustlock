// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);

    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) external returns (bool);

    function balanceOf(address account) external view returns (uint256);
}

interface ICreatorAccess {
    function canCreate(address account) external view returns (bool);
}

contract DoubleDeposit {
    struct secdep {
        address initiator;
        address oponent;
        uint128 AmountInitiator;
        uint128 planedAmountOponent;
        bool oponentDeposit;
        address coin; // address(0) = ETH, otherwise ERC20
        bool oponentCanControl;
        bool initiatorAgreeWithdraw;
        bool oponentAgreeWithdraw;
    }

    ICreatorAccess public immutable creatorAccess;

    // Deleted deposits stay as empty array cells. This keeps old indexes stable
    // for historical events, but getSecDep(index) will return zeroed fields.
    secdep[] private secdeps;

    event create(
        address indexed initiator,
        address indexed oponent,
        uint256 index
    );

    event oponent(
        address indexed initiator,
        address indexed oponent,
        uint256 index
    );

    event withdraw(
        address indexed initiator,
        address indexed oponent,
        uint256 index
    );

    event withdrawAgreement(
        address indexed initiator,
        address indexed oponent,
        uint256 index,
        bool action
    );

    constructor(address _creatorAccess) {
        require(_creatorAccess != address(0), "creator access is zero");
        creatorAccess = ICreatorAccess(_creatorAccess);
    }

    // 1. Create ETH deposit
    // The initiator locks ETH in this same transaction through msg.value.
    function createEth(
        address _oponent,
        uint128 _planedAmountOponent,
        bool _oponentCanControl
    ) external payable returns (uint256 index) {
        require(creatorAccess.canCreate(msg.sender), "creator not allowed");
        require(_oponent != address(0), "oponent is zero");
        require(_oponent != msg.sender, "oponent is initiator");
        require(msg.value > 0, "no eth");
        require(msg.value <= type(uint128).max, "too much eth");
        require(_planedAmountOponent > 0, "oponent amount is zero");
        require(_planedAmountOponent <= type(uint128).max, "too much eth");

        // The new array position becomes the deposit id visible to the UI.
        index = secdeps.length;

        secdeps.push(
            secdep({
                initiator: msg.sender,
                oponent: _oponent,
                AmountInitiator: uint128(msg.value),
                planedAmountOponent: _planedAmountOponent,
                oponentDeposit: false,
                coin: address(0),
                oponentCanControl: _oponentCanControl,
                initiatorAgreeWithdraw: false,
                oponentAgreeWithdraw: false
            })
        );

        emit create(msg.sender, _oponent, index);
    }

    // Some older ERC-20 contracts do not return a boolean. Low-level calls let us
    // support both styles while still reverting on failed transfers.
    function _safeTransferFrom(
        address token,
        address from,
        address to,
        uint256 amount
    ) internal {
        (bool success, bytes memory data) = token.call(
            abi.encodeWithSelector(
                IERC20.transferFrom.selector,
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

    // Sends ERC-20 tokens already held by this contract back to a participant.
    function _safeTransfer(address token, address to, uint256 amount) internal {
        (bool success, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20.transfer.selector, to, amount)
        );

        require(success, "transfer failed");

        if (data.length > 0) {
            require(abi.decode(data, (bool)), "transfer returned false");
        }
    }

    // 2. Create ERC20 deposit
    // Before this call the initiator must approve this contract for
    // _AmountInitiator. The frontend does that through token.approve().
    function createErc20(
        address _coin,
        address _oponent,
        uint128 _AmountInitiator,
        uint128 _planedAmountOponent,
        bool _oponentCanControl
    ) external returns (uint256 index) {
        require(creatorAccess.canCreate(msg.sender), "creator not allowed");
        require(_coin != address(0), "coin is zero");
        require(_oponent != address(0), "oponent is zero");
        require(_oponent != msg.sender, "oponent is initiator");
        require(_AmountInitiator > 0, "initiator amount is zero");
        require(_planedAmountOponent > 0, "oponent amount is zero");

        uint256 balanceBefore = IERC20(_coin).balanceOf(address(this));

        _safeTransferFrom(_coin, msg.sender, address(this), _AmountInitiator);

        uint256 balanceAfter = IERC20(_coin).balanceOf(address(this));

        // Fee-on-transfer/rebasing tokens could send less than requested. This
        // app treats the planned amount as exact, so such tokens are rejected.
        require(
            balanceAfter - balanceBefore == _AmountInitiator,
            "erc20 amount is not exact"
        );

        index = secdeps.length;

        secdeps.push(
            secdep({
                initiator: msg.sender,
                oponent: _oponent,
                AmountInitiator: _AmountInitiator,
                planedAmountOponent: _planedAmountOponent,
                oponentDeposit: false,
                coin: _coin,
                oponentCanControl: _oponentCanControl,
                initiatorAgreeWithdraw: false,
                oponentAgreeWithdraw: false
            })
        );

        emit create(msg.sender, _oponent, index);
    }

    // 3. Oponent deposits ETH
    function oponentDepositEth(uint256 index) external payable {
        require(index < secdeps.length, "bad index");

        secdep storage item = secdeps[index];

        require(item.initiator != address(0), "empty cell");
        require(item.coin == address(0), "not eth");
        require(msg.sender == item.oponent, "not oponent");
        require(!item.oponentDeposit, "already deposited");
        require(msg.value >= item.planedAmountOponent, "not enough eth");

        // State is updated before the external refund call. If refund fails,
        // the whole transaction reverts and this flag change is undone.
        item.oponentDeposit = true;

        uint256 extra = msg.value - item.planedAmountOponent;

        // The opponent may overpay accidentally. Only the exact planned amount
        // stays locked; the rest is returned immediately.
        if (extra > 0) {
            (bool refundOk, ) = msg.sender.call{value: extra}("");
            require(refundOk, "refund failed");
        }

        emit oponent(item.initiator, item.oponent, index);
    }

    // 4. Oponent deposits ERC20
    // Before this call the opponent must approve this contract for the planned
    // opponent amount.
    function oponentDepositErc20(uint256 index) external {
        require(index < secdeps.length, "bad index");

        secdep storage item = secdeps[index];

        require(item.initiator != address(0), "empty cell");
        require(item.coin != address(0), "not erc20");
        require(msg.sender == item.oponent, "not oponent");
        require(!item.oponentDeposit, "already deposited");

        uint256 balanceBefore = IERC20(item.coin).balanceOf(address(this));

        _safeTransferFrom(
            item.coin,
            msg.sender,
            address(this),
            item.planedAmountOponent
        );

        uint256 balanceAfter = IERC20(item.coin).balanceOf(address(this));

        // The contract accepts only exact incoming token amounts for the same
        // reason as createErc20: the recorded lock must match actual custody.
        require(
            balanceAfter - balanceBefore == item.planedAmountOponent,
            "erc20 amount is not exact"
        );

        item.oponentDeposit = true;

        emit oponent(item.initiator, item.oponent, index);
    }

    function agreeWithdraw(uint256 index, bool action) external {
        require(index < secdeps.length, "bad index");

        secdep storage item = secdeps[index];

        require(item.initiator != address(0), "empty cell");
        require(item.oponent != address(0), "oponent is zero");
        require(item.oponentCanControl, "oponent control disabled");

        if (msg.sender == item.initiator) {
            item.initiatorAgreeWithdraw = action;
        } else if (msg.sender == item.oponent) {
            item.oponentAgreeWithdraw = action;
        } else {
            revert("not participant");
        }

        emit withdrawAgreement(
            item.initiator,
            item.oponent,
            index,
            action
        );

        if (item.initiatorAgreeWithdraw && item.oponentAgreeWithdraw) {
            _withdrawBoth(index, msg.sender);
        }
    }

    // 5. Withdraw both sides
    // Contract sends money to initiator and oponent if they have deposited.
    // Then cell becomes zeroed by delete.
    function withdrawBoth(uint256 index) external {
        _withdrawBoth(index, msg.sender);
    }

    function _withdrawBoth(uint256 index, address actor) internal {
        require(index < secdeps.length, "bad index");

        secdep memory item = secdeps[index];

        require(item.initiator != address(0), "empty cell");

        if (item.oponentCanControl) {
            require(
                actor == item.initiator || actor == item.oponent,
                "not participant"
            );
            require(
                item.initiatorAgreeWithdraw && item.oponentAgreeWithdraw,
                "withdraw not approved"
            );
        } else {
            require(actor == item.initiator, "not initiator");
        }

        // Delete before transfers protects this function from re-entering the
        // same deposit if a recipient is a contract with a fallback function.
        delete secdeps[index];

        if (item.coin == address(0)) {
            // ETH: always return initiator's deposit
            (bool ok1, ) = item.initiator.call{value: item.AmountInitiator}("");
            require(ok1, "eth to initiator failed");

            // If oponent deposited, return oponent's deposit too
            if (item.oponentDeposit) {
                (bool ok2, ) = item.oponent.call{
                    value: item.planedAmountOponent
                }("");
                require(ok2, "eth to oponent failed");
            }
        } else {
            // ERC20: always return initiator's deposit
            _safeTransfer(item.coin, item.initiator, item.AmountInitiator);

            // If oponent deposited, return oponent's deposit too
            if (item.oponentDeposit) {
                _safeTransfer(
                    item.coin,
                    item.oponent,
                    item.planedAmountOponent
                );
            }
        }

        emit withdraw(item.initiator, item.oponent, index);
    }

    // Only one view function
    function getSecDep(uint256 index) external view returns (secdep memory) {
        require(index < secdeps.length, "bad index");
        return secdeps[index];
    }
}
