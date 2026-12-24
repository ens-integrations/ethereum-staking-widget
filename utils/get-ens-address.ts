import { type Address, type PublicClient, createClient, custom } from 'viem';
import { getEnsAddress as viemGetEnsAddress, normalize } from 'viem/ens';

/**
 * Resolves an ENS name to an address.
 *
 * App clients have CCIP-Read (ERC-3668) turned off, but ENS needs it: names
 * with an offchain or L2 resolver revert with OffchainLookup without it.
 * It is enabled here for the name lookup only, over the same transport.
 */
export const getEnsAddress = async (
  name: string,
  client: PublicClient,
): Promise<Address | null> => {
  // Spreading the client is not enough: its bound actions keep `ccipRead: false`
  const ensClient = createClient({
    chain: client.chain,
    // retries are up to the original transport
    transport: custom({ request: client.request }, { retryCount: 0 }),
  });

  return viemGetEnsAddress(ensClient, { name: normalize(name) });
};
