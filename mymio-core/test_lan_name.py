"""Tests never bind an mDNS socket, even if zeroconf is installed."""
import asyncio
from contextlib import redirect_stdout
import io
import sys
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch

import lan_name


class DiscoveryTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.name = "mymio.local."
        self.address = "192.168.2.45"
        self.args = [self.address, "8877"]
        self.out = io.StringIO()
        self.resolver = Mock(async_request=AsyncMock(return_value=False))
        self.sent = AsyncMock()
        self.network = Mock(async_close=AsyncMock(), async_register_service=AsyncMock(side_effect=self.register))
        self.library = ModuleType("zeroconf")
        self.library.IPVersion = SimpleNamespace(V4Only=object())
        self.library.AddressResolver = Mock(return_value=self.resolver)
        self.library.ServiceInfo = Mock()
        self.library.NonUniqueNameException = type("NonUniqueNameException", (Exception,), {})
        self.backend = ModuleType("zeroconf.asyncio")
        self.backend.AsyncZeroconf = Mock(return_value=self.network)
        self.enterContext(patch.dict(sys.modules, {"zeroconf":self.library, "zeroconf.asyncio":self.backend}))
        self.enterContext(redirect_stdout(self.out))

    async def register(self, *args, **kwargs):
        return self.sent()

    async def test_ready_only_after_announcement_then_goodbye_after_eof(self):
        self.resolver.async_request.return_value = True
        self.resolver.parsed_addresses.return_value = [self.address]
        waiting, done = asyncio.Event(), asyncio.Event()

        async def wait():
            waiting.set()
            await done.wait()

        process = asyncio.create_task(lan_name.serve(self.args, wait))
        await asyncio.wait_for(waiting.wait(), 1)
        self.sent.assert_awaited_once()
        self.assertEqual(self.out.getvalue(), "ready\n")
        self.backend.AsyncZeroconf.assert_called_once_with(
            interfaces=[self.address], ip_version=self.library.IPVersion.V4Only)
        self.library.AddressResolver.assert_called_once_with(self.name)
        self.resolver.async_request.assert_awaited_once_with(self.network.zeroconf, timeout=850)
        self.library.ServiceInfo.assert_called_once_with(
            "_mymio-pad._tcp.local.", "Mymio Launchpad._mymio-pad._tcp.local.",
            server=self.name, port=8877, parsed_addresses=[self.address],
            properties={"scheme":"http", "path":"/launchpad"})
        self.network.async_register_service.assert_awaited_once_with(
            self.library.ServiceInfo.return_value, allow_name_change=False)
        self.network.async_close.assert_not_awaited()
        self.assertFalse(process.done())
        done.set()
        self.assertEqual(await process, 0)
        self.network.async_close.assert_awaited_once()
        self.assertEqual(self.out.getvalue(), "ready\n")

    async def check_failure(self, expected="unavailable", args=None):
        wait = AsyncMock()
        self.assertNotEqual(await lan_name.serve(self.args if args is None else args, wait), 0)
        self.assertEqual(self.out.getvalue(), expected + "\n")
        wait.assert_not_awaited()
        self.out.truncate(0)
        self.out.seek(0)

    async def test_other_machine_owns_hostname(self):
        self.resolver.async_request.return_value = True
        self.resolver.parsed_addresses.return_value = [self.address, "192.168.2.3"]
        await self.check_failure("conflict")
        self.network.async_register_service.assert_not_awaited()
        self.network.async_close.assert_awaited_once()

    async def test_service_collision_is_not_renamed(self):
        self.network.async_register_service.side_effect = self.library.NonUniqueNameException
        await self.check_failure("conflict")
        self.network.async_close.assert_awaited_once()

    async def test_cannot_join_interface(self):
        self.backend.AsyncZeroconf.side_effect = OSError("interface disappeared")
        await self.check_failure()

    async def test_startup_timeout_releases_socket(self):
        async def stalled(*args, **kwargs):
            await asyncio.Event().wait()

        self.resolver.async_request.side_effect = stalled
        with patch.object(lan_name, "STARTUP_SECONDS", 0.02):
            await asyncio.wait_for(self.check_failure(), 1)
        self.network.async_close.assert_awaited_once()

    async def test_missing_package(self):
        with patch.dict(sys.modules, {"zeroconf": None}):
            await self.check_failure()

    async def test_invalid_addresses_and_ports_never_open_sockets(self):
        for args in [[], ["10.1.2.3"], ["::1", "80"], ["192.168.1.2", "0"], ["192.168.1.2", "65536"],
                     ["172.32.0.1", "80"], ["8.8.8.8", "80"], ["127.0.0.1", "80"], ["0.0.0.0", "80"],
                     ["10.1.2.3", "http"], ["192.168.1.2", "80", "extra"]]:
            await self.check_failure(args=args)
        self.backend.AsyncZeroconf.assert_not_called()

    async def test_eof_and_close_failure_do_not_print_a_second_status(self):
        self.network.async_close.side_effect = OSError("already closed")
        with patch("sys.stdin", SimpleNamespace(buffer=io.BytesIO(b"unused"))):
            self.assertEqual(await asyncio.wait_for(lan_name.serve(self.args), 1), 0)
        self.network.async_close.assert_awaited_once()
        self.assertEqual(self.out.getvalue(), "ready\n")


if __name__ == "__main__":
    unittest.main()
