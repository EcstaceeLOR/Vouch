import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

// Official Zama cUSDCMock on BSC testnet.
const CUSDC_MOCK = '0xbD875FBC6048461f703691793049Da082CeF9e78';

export default buildModule('VouchModule', (m) => {
  const token = m.getParameter('token', CUSDC_MOCK);
  const maxAttempts = m.getParameter('maxAttempts', 20);
  // A changed contract needs a new id here. The old one stays in the deployment record.
  const vouch = m.contract('Vouch', [token, maxAttempts], { id: 'VouchWithHistory' });
  // Works next to Vouch, so deploying it again never touches anyone's vouches or debts.
  return { vouch, repayments: m.contract('Repayments', [vouch]) };
});
