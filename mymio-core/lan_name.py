"""Announce the enabled Lyv phone listener until its parent closes stdin."""
from __future__ import annotations

import asyncio
from contextlib import suppress
from ipaddress import IPv4Address, IPv4Network
import sys

HOST = "mymio.local."
SERVICE = "_mymio-pad._tcp.local."
STARTUP_SECONDS = 4
NETWORKS = tuple(map(IPv4Network, ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")))


def endpoint(args):
    address, port = args
    ip = IPv4Address(address)
    if not any(ip in network for network in NETWORKS):
        raise ValueError("Select a private IPv4 adapter.")
    if not port.isascii() or not port.isdecimal() or not 1 <= int(port) <= 65535:
        raise ValueError("Select a valid listener port.")
    return str(ip), int(port)


async def announce(network, address: str, port: int) -> str:
    from zeroconf import AddressResolver, NonUniqueNameException, ServiceInfo

    resolver = AddressResolver(HOST)
    if await resolver.async_request(network.zeroconf, timeout=850):
        if any(candidate != address for candidate in resolver.parsed_addresses()):
            return "conflict"
    record = ServiceInfo(SERVICE, "Mymio Launchpad." + SERVICE, server=HOST,
                         port=port, parsed_addresses=[address],
                         properties={"scheme": "http", "path": "/launchpad"})
    try:
        # Registration checks the name first, then returns the announcement task.
        announced = await network.async_register_service(record, allow_name_change=False)
        await announced
    except NonUniqueNameException:
        return "conflict"
    return "ready"


async def wait_for_eof():
    # Keep the event loop responsive to name queries while the parent runs.
    while await asyncio.to_thread(sys.stdin.buffer.read, 4096):
        pass


async def serve(args, wait=wait_for_eof) -> int:
    network = None
    try:
        try:
            address, port = endpoint(args)
            from zeroconf import IPVersion
            from zeroconf.asyncio import AsyncZeroconf

            async with asyncio.timeout(STARTUP_SECONDS):
                network = AsyncZeroconf(interfaces=[address], ip_version=IPVersion.V4Only)
                status = await announce(network, address, port)
        except Exception:
            # A missing dependency, timeout or absent adapter leaves the numeric URL usable.
            status = "unavailable"
        print(status, flush=True)
        if status != "ready":
            return 1
        await wait()
        return 0
    finally:
        if network is not None:
            # AsyncZeroconf withdraws the records before releasing the sockets.
            with suppress(Exception):
                async with asyncio.timeout(2):
                    await network.async_close()


if __name__ == "__main__":
    raise SystemExit(asyncio.run(serve(sys.argv[1:])))
