const { expect } = require('chai');
const DevPhoneServer = require('../../dist/commands/dev-phone');

const DEV_PHONE_NAME = 'dev-phone-alice-at-gomotive-dot-com';

const fakeTwilioClient = (existingKeys = []) => {
    const keys = [...existingKeys];
    const removed = [];
    const keysFn = (sid) => ({
        remove: async () => {
            removed.push(sid);
            const index = keys.findIndex((key) => key.sid === sid);
            if (index >= 0) keys.splice(index, 1);
        },
    });
    keysFn.list = async () => [...keys];
    return {
        removed,
        keys: keysFn,
        newKeys: {
            create: async ({ friendlyName }) => {
                const key = { sid: 'SKcreatedbythisrun', secret: 'secret', friendlyName };
                keys.push(key);
                return key;
            },
        },
    };
};

const devPhone = (apiKey, twilioClient) => {
    const server = Object.create(DevPhoneServer.prototype);
    server.currentProfile = { apiKey, apiSecret: 'profile-secret' };
    server.devPhoneName = DEV_PHONE_NAME;
    Object.defineProperty(server, 'twilioClient', { value: twilioClient });
    return server;
};

describe('dev-phone API key lifecycle', () => {
    let log;
    beforeEach(() => {
        log = console.log;
        console.log = () => {};
    });
    afterEach(() => {
        console.log = log;
    });

    it('deletes the key it created when the profile has account credentials', async () => {
        const client = fakeTwilioClient();
        const server = devPhone('ACaccountsid', client);

        server.apikey = await server.reuseOrCreateApiKey();
        expect(server.currentProfile.apiKey).to.equal('SKcreatedbythisrun');

        await server.destroyApiKeys();
        expect(client.removed).to.deep.equal(['SKcreatedbythisrun']);
    });

    it('never deletes the profile key when the profile already uses an API key', async () => {
        const profileKey = { sid: 'SKprofilekey', friendlyName: DEV_PHONE_NAME };
        const client = fakeTwilioClient([profileKey]);
        const server = devPhone('SKprofilekey', client);

        server.apikey = await server.reuseOrCreateApiKey();
        await server.destroyApiKeys();
        await server.destroyAllApiKeys();

        expect(server.apikey.sid).to.equal('SKprofilekey');
        expect(client.removed).to.deep.equal([]);
    });

    it('--clear removes leftover dev-phone keys but keeps the key this run uses', async () => {
        const client = fakeTwilioClient([
            { sid: 'SKleftover1', friendlyName: 'dev-phone-0879' },
            { sid: 'SKleftover2', friendlyName: 'dev-phone-bob-at-gomotive-dot-com' },
            { sid: 'SKunrelated', friendlyName: 'Billing Integration' },
        ]);
        const server = devPhone('ACaccountsid', client);

        server.apikey = await server.reuseOrCreateApiKey();
        await server.destroyAllApiKeys();

        expect(client.removed).to.have.members(['SKleftover1', 'SKleftover2']);
        expect(client.removed).to.not.include('SKcreatedbythisrun');
        expect(client.removed).to.not.include('SKunrelated');
    });
});
