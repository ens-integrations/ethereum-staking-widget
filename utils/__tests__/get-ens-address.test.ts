import {
  type Hex,
  RpcRequestError,
  createPublicClient,
  custom,
  encodeAbiParameters,
  encodeErrorResult,
  encodeFunctionResult,
  parseAbi,
} from 'viem';
import { mainnet } from 'viem/chains';

import { getEnsAddress } from '../get-ens-address';

const UNIVERSAL_RESOLVER = mainnet.contracts.ensUniversalResolver.address;
const RESOLVED = '0x779981590E7Ccc0CFAe8040Ce7151324747cDb97';
const CALLBACK_SELECTOR = '0xaabbccdd';
const GATEWAY_URL = 'https://gateway.example/{sender}/{data}.json';

const resolverAbi = parseAbi([
  'function resolveWithGateways(bytes name, bytes data, string[] gateways) view returns (bytes result, address resolver)',
  'error OffchainLookup(address sender, string[] urls, bytes callData, bytes4 callbackFunction, bytes extraData)',
]);

const resolvedResult = encodeFunctionResult({
  abi: resolverAbi,
  functionName: 'resolveWithGateways',
  result: [
    encodeAbiParameters([{ type: 'address' }], [RESOLVED]),
    UNIVERSAL_RESOLVER,
  ],
});

const offchainLookup = encodeErrorResult({
  abi: resolverAbi,
  errorName: 'OffchainLookup',
  args: [UNIVERSAL_RESOLVER, [GATEWAY_URL], '0x1234', CALLBACK_SELECTOR, '0x'],
});

// the same setting as the app clients in Web3Provider
const createAppClient = (onCall: (data: Hex) => Hex) =>
  createPublicClient({
    chain: mainnet,
    ccipRead: false,
    transport: custom(
      {
        request: async ({ params }) => onCall(params[0].data),
      },
      { retryCount: 0 },
    ),
  });

describe('getEnsAddress', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves an onchain name without a gateway request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const client = createAppClient(() => resolvedResult);

    await expect(getEnsAddress('lido.eth', client)).resolves.toBe(RESOLVED);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('follows OffchainLookup though the app client has CCIP-Read off', async () => {
    const fetchMock = vi.fn(async () => Response.json({ data: '0x5678' }));
    vi.stubGlobal('fetch', fetchMock);

    const client = createAppClient((data) => {
      if (data.startsWith(CALLBACK_SELECTOR)) return resolvedResult;
      throw new RpcRequestError({
        body: {},
        url: 'https://rpc.example',
        error: { code: 3, message: 'execution reverted', data: offchainLookup },
      });
    });

    await expect(getEnsAddress('offchain.eth', client)).resolves.toBe(RESOLVED);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
