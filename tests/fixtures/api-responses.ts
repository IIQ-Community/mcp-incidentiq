import { IIQTicket, IIQUser, IIQAsset, IIQLocation } from '../../src/types/common';

/** Fixture records carry display fields IIQ sends that the src types do not model. */
export type FixtureUser = IIQUser & { PhoneNumber?: string };
export type FixtureAsset = IIQAsset & {
  ModelName?: string;
  ManufacturerName?: string;
  StatusName?: string;
  LocationName?: string;
  AssignedUserName?: string;
  AssignedUserId?: string;
  PurchaseDate?: string;
};

export const mockTickets: IIQTicket[] = [
  {
    TicketId: 'ticket-1',
    TicketNumber: 10001,
    Subject: 'Chromebook won\'t turn on',
    Description: 'Student\'s Chromebook in room 203 is not powering on',
    StatusId: '1',
    StatusName: 'Open',
    PriorityId: '2',
    PriorityName: 'Medium',
    CategoryId: '1',
    CategoryName: 'Hardware',
    LocationId: 'loc-1',
    LocationName: 'Main Building - Room 203',
    RequestorId: 'user-1',
    RequestorName: 'Jane Staff',
    AssignedToId: 'agent-1',
    AssignedToName: 'Sally Technician',
    CreatedDate: '2024-01-15T10:00:00Z',
    ModifiedDate: '2024-01-15T10:30:00Z',
    AssetId: 'asset-1',
    AssetTag: 'CHR-12345',
  },
  {
    TicketId: 'ticket-2',
    TicketNumber: 10002,
    Subject: 'WiFi connectivity issues',
    Description: 'Multiple students reporting WiFi problems in the library',
    StatusId: '2',
    StatusName: 'In Progress',
    PriorityId: '3',
    PriorityName: 'High',
    CategoryId: '3',
    CategoryName: 'Network',
    LocationId: 'loc-2',
    LocationName: 'Library',
    RequestorId: 'user-2',
    RequestorName: 'John Student',
    CreatedDate: '2024-01-15T09:00:00Z',
    ModifiedDate: '2024-01-15T11:00:00Z',
  },
];

export const mockUsers: FixtureUser[] = [
  {
    UserId: 'user-1',
    Username: 'jstaff',
    Email: 'jane.staff@example.test',
    FirstName: 'Jane',
    LastName: 'Staff',
    FullName: 'Jane Staff',
    Role: { RoleId: 'role-staff', Name: 'Staff' },
    LocationId: 'loc-1',
    LocationName: 'Main Building',
    IsActive: true,
    PhoneNumber: '555-0100',
  },
  {
    UserId: 'user-2',
    Username: 'jstudent',
    Email: 'john.student@example.test',
    FirstName: 'John',
    LastName: 'Student',
    FullName: 'John Student',
    Role: { RoleId: 'role-staff', Name: 'Staff' },
    LocationId: 'loc-2',
    LocationName: 'Library',
    IsActive: true,
    PhoneNumber: '555-0101',
  },
  {
    UserId: 'student-1',
    Username: 'juser',
    Email: 'jane.user@example.test',
    FirstName: 'Jane',
    LastName: 'User',
    FullName: 'Jane User',
    LocationId: 'loc-1',
    LocationName: 'Main Building',
    IsActive: true,
    Role: { RoleId: 'role-student', Name: 'Student' },
    Grade: '10',
  },
  {
    UserId: 'agent-1',
    Username: 'stech',
    Email: 'sally.technician@example.test',
    FirstName: 'Sally',
    LastName: 'Technician',
    FullName: 'Sally Technician',
    Role: { RoleId: 'role-agent', Name: 'Agent' },
    LocationId: 'loc-3',
    LocationName: 'IT Office',
    IsActive: true,
    PhoneNumber: '555-0911',
  },
];

export const mockAssets: FixtureAsset[] = [
  {
    AssetId: 'asset-1',
    AssetTag: 'CHR-12345',
    SerialNumber: 'SN123456789',
    AssetTypeName: 'Chromebook',
    ModelName: 'HP Chromebook 11 G9',
    ManufacturerName: 'HP',
    StatusName: 'Active',
    LocationId: 'loc-1',
    LocationName: 'Main Building - Room 203',
    AssignedUserId: 'student-1',
    AssignedUserName: 'Jane User',
    PurchaseDate: '2023-08-01',
    WarrantyExpirationDate: '2026-08-01',
  },
  {
    AssetId: 'asset-2',
    AssetTag: 'CHR-12346',
    SerialNumber: 'SN123456790',
    AssetTypeName: 'Chromebook',
    ModelName: 'Dell Chromebook 3100',
    ManufacturerName: 'Dell',
    StatusName: 'Repair',
    LocationId: 'loc-3',
    LocationName: 'IT Office',
    Notes: 'Screen cracked, awaiting parts',
    PurchaseDate: '2023-08-01',
    WarrantyExpirationDate: '2026-08-01',
  },
  {
    AssetId: 'asset-3',
    AssetTag: 'IPD-00123',
    SerialNumber: 'DMPQ2345678',
    AssetTypeName: 'iPad',
    ModelName: 'iPad 9th Gen',
    ManufacturerName: 'Apple',
    StatusName: 'Active',
    LocationId: 'loc-2',
    LocationName: 'Library',
    AssignedUserId: 'user-2',
    AssignedUserName: 'John Student',
    PurchaseDate: '2023-09-01',
    WarrantyExpirationDate: '2024-09-01',
  },
];

export const mockLocations: IIQLocation[] = [
  {
    LocationId: 'loc-1',
    LocationName: 'Main Building',
    LocationTypeName: 'Building',
  },
  {
    LocationId: 'loc-1-203',
    LocationName: 'Room 203',
    LocationTypeName: 'Classroom',
    ParentLocationId: 'loc-1',
    BuildingName: 'Main Building',
    RoomNumber: '203',
  },
  {
    LocationId: 'loc-2',
    LocationName: 'Library',
    LocationTypeName: 'Building',
  },
  {
    LocationId: 'loc-3',
    LocationName: 'IT Office',
    LocationTypeName: 'Office',
    ParentLocationId: 'loc-1',
    BuildingName: 'Main Building',
    RoomNumber: '101',
  },
  {
    LocationId: 'loc-4',
    LocationName: 'Gymnasium',
    LocationTypeName: 'Building',
  },
];