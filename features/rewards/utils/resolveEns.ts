import { PublicClient } from 'viem';

import { getEnsAddress } from 'utils/get-ens-address';

export const resolveEns = async (
  name: string | Promise<string>,
  client: PublicClient,
): Promise<string | null> => {
  const resolvedName = typeof name === 'string' ? name : await name;
  return await getEnsAddress(resolvedName, client);
};
