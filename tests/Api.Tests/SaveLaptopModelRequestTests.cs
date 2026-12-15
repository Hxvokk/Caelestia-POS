using System.ComponentModel.DataAnnotations;
using Api.Modules.Inventory.Contracts;
using Xunit;

namespace Api.Tests;

public sealed class SaveLaptopModelRequestTests
{
    [Fact]
    public void ACpuThreadsValueIsNotRequiredSoAnAppleModelCanBeSaved()
    {
        var request = new SaveLaptopModelRequest
        {
            BrandId = 1,
            Name = "MacBook Neo",
            ProcessorOrChip = "Apple M5",
            CpuCores = 10,
            CpuThreads = null,
            UnifiedMemoryGb = 16,
            StorageGb = 512,
            StorageType = "SSD",
            Gpu = "Apple GPU",
            GpuType = "integrada",
            CpuLevel = "alto",
            GpuLevel = "medio",
            Price = 25_000m
        };

        var results = new List<ValidationResult>();
        var valid = Validator.TryValidateObject(request, new ValidationContext(request), results, validateAllProperties: true);

        Assert.True(valid, string.Join("; ", results.Select(result => result.ErrorMessage)));
    }

    [Fact]
    public void ACpuThreadsValueThatIsGivenMustStillBePositive()
    {
        var request = new SaveLaptopModelRequest
        {
            BrandId = 1,
            Name = "Modelo",
            ProcessorOrChip = "CPU",
            CpuThreads = 0,
            StorageGb = 512,
            StorageType = "SSD",
            CpuLevel = "alto",
            GpuLevel = "medio",
            Price = 25_000m
        };

        var valid = Validator.TryValidateObject(request, new ValidationContext(request), new List<ValidationResult>(), validateAllProperties: true);

        Assert.False(valid);
    }
}
