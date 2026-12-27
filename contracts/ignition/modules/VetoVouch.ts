import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

// Official Zama cUSDCMock on BSC testnet.
const CUSDC_MOCK = '0xbD875FBC6048461f703691793049Da082CeF9e78';

export default buildModule('VetoVouchModule', (m) => {
  const token = m.getParameter('token', CUSDC_MOCK);
  const maxAttempts = m.getParameter('maxAttempts', 20);
  return { vetoVouch: m.contract('VetoVouch', [token, maxAttempts]) };
});
